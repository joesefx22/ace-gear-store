import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import type { OrderItemSnapshot, ShippingAddressSnapshot } from "@/lib/core/types";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import {
  GUEST_ORDER_TOKEN_TTL_MS,
  generateSecretToken,
} from "@/lib/auth/guest-tokens";
import { RESERVATION_TTL_MINUTES } from "@/lib/core/constants";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  InsufficientStockError,
  VariantConsistencyError,
  reserveOrderInventory,
} from "@/lib/core/inventory";
import { logger } from "@/lib/core/logger";
import {
  computeOrderTotals,
  multiplyMinorByQty,
  parseMinorUnits,
  serializeMinor,
  toSafePaymobCents,
} from "@/lib/core/money";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { formatZodError, quickOrderRequestSchema } from "@/lib/core/validation";
import { buildStoreOrderWhatsAppLink } from "@/lib/core/whatsapp";
import { allocateInstaPayDiscountMinor } from "@/lib/payments/instapay-unique";
import { enqueueOutboxEvent } from "@/lib/payments/ledger";
import { getShippingProvider } from "@/lib/shipping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`quick-order:${ip}`, RATE_LIMITS.quickOrder);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = quickOrderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const user = await getCurrentUser(req);
  const payload = await getPayload({ config: configPromise });

  try {
    const [pAr, pEn] = await Promise.all([
      payload
        .findByID({
          collection: "products",
          id: String(input.productId),
          locale: "ar",
          depth: 1,
          overrideAccess: true,
        })
        .catch(() => null),
      payload
        .findByID({
          collection: "products",
          id: String(input.productId),
          locale: "en",
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null),
    ]);

    if (!pAr || (pAr as any)._status !== "published") {
      return NextResponse.json(
        { message: "Product not available" },
        { status: 404 },
      );
    }

    const usesVariants = Boolean((pAr as any).enableVariants);
    if (usesVariants && !input.variantId) {
      return NextResponse.json(
        { message: "Please select a variant/size first" },
        { status: 400 },
      );
    }
    if (!usesVariants && input.variantId) {
      return NextResponse.json(
        { message: "Product does not support variants" },
        { status: 400 },
      );
    }

    let variant: any = null;
    if (input.variantId) {
      variant = await payload
        .findByID({
          collection: "variants",
          id: String(input.variantId),
          depth: 1,
          overrideAccess: true,
        })
        .catch(() => null);
      if (!variant) {
        return NextResponse.json({ message: "Variant not found" }, { status: 404 });
      }
      const ownerId =
        typeof variant.product === "object" && variant.product !== null
          ? Number(variant.product.id)
          : Number(variant.product);
      if (ownerId !== input.productId) {
        return NextResponse.json(
          { message: "Variant does not belong to product" },
          { status: 400 },
        );
      }
    }

    const unitPriceMinor = parseMinorUnits(
      variant ? variant.priceMinor : (pAr as any).priceMinor,
    );
    const lineTotalMinor = multiplyMinorByQty(unitPriceMinor, input.quantity);

    const shippingProvider = getShippingProvider();
    const quote = shippingProvider.calculateRate
      ? await shippingProvider.calculateRate({
          governorateCode: input.governorateCode,
          subtotalMinor: lineTotalMinor,
          locale: input.locale,
        })
      : {
          governorateCode: input.governorateCode,
          governorateName: input.governorateCode,
          feeMinor: 0n,
          freeShippingApplied: false,
          estimatedDays: "2-4 business days",
        };

    const totals = computeOrderTotals({
      items: [{ unitPriceMinor, quantity: input.quantity }],
      shippingFeeMinor: quote.feeMinor,
    });

    const variantLabel = variant?.options
      ? (variant.options as any[])
          .map((o) => (typeof o === "object" && o?.label ? String(o.label) : null))
          .filter(Boolean)
          .join(" / ") || null
      : null;

    const brandCanonical =
      typeof (pAr as any).brand === "object" && (pAr as any).brand !== null
        ? String((pAr as any).brand.canonicalName ?? "")
        : "";
    const primaryMedia =
      typeof (pAr as any).primaryImage === "object" && (pAr as any).primaryImage !== null
        ? (pAr as any).primaryImage
        : null;

    const snapshot: OrderItemSnapshot = {
      productId: input.productId,
      variantId: input.variantId ?? null,
      sku: variant?.sku ?? null,
      titleAr: String((pAr as any).title ?? ""),
      titleEn: String((pEn as any)?.title ?? (pAr as any).title ?? ""),
      brandCanonical,
      variantLabel,
      condition: (pAr as any).condition ?? "new",
      conditionGrade: (pAr as any).conditionGrade ?? null,
      imageUrl: primaryMedia?.url ?? null,
      mediaAssetId: primaryMedia?.id ? Number(primaryMedia.id) : null,
    };

    const addressSnapshot: ShippingAddressSnapshot = {
      fullName: input.customerName,
      phone: input.customerPhone,
      governorateCode: quote.governorateCode,
      governorateName: quote.governorateName,
      addressLine1: input.addressLine1,
      country: "EG",
    };

    const guestAccess = !user ? generateSecretToken() : null;
    const expiresAt = new Date(
      Date.now() + RESERVATION_TTL_MINUTES[input.paymentMethod] * 60 * 1000,
    );

    const { orderId, finalTotals } = await withPayloadTransaction(
      payload as any,
      req,
      async (txReq, tx) => {
        const instapayDiscountMinor =
          input.paymentMethod === "instapay"
            ? await allocateInstaPayDiscountMinor(tx, totals.totalMinor)
            : 0n;
        const finalTotals = computeOrderTotals({
          items: [{ unitPriceMinor, quantity: input.quantity }],
          shippingFeeMinor: quote.feeMinor,
          discountMinor: instapayDiscountMinor,
        });

        const order = await payload.create({
          collection: "orders",
          overrideAccess: true,
          req: txReq,
          data: {
            customer: user ? Number(user.id) : undefined,
            guestAccessTokenHash: guestAccess?.hash ?? undefined,
            guestAccessExpiresAt: guestAccess
              ? new Date(Date.now() + GUEST_ORDER_TOKEN_TTL_MS).toISOString()
              : undefined,
            status: "pending_confirmation",
            fulfillmentStatus: "unfulfilled",
            paymentMethod: input.paymentMethod,
            localeAtOrder: input.locale,
            customerName: input.customerName,
            customerPhone: input.customerPhone,
            customerEmail: input.customerEmail ?? user?.email ?? undefined,
            shippingAddressSnapshot: addressSnapshot,
            items: [
              {
                product: input.productId,
                ...(input.variantId ? { variant: input.variantId } : {}),
                productSnapshot: snapshot,
                quantity: input.quantity,
                unitPriceMinor: toSafePaymobCents(unitPriceMinor),
                discountMinor: 0,
                lineTotalMinor: toSafePaymobCents(lineTotalMinor),
              },
            ],
            subtotalMinor: toSafePaymobCents(finalTotals.subtotalMinor),
            shippingFeeMinor: toSafePaymobCents(finalTotals.shippingFeeMinor),
            discountMinor: toSafePaymobCents(finalTotals.discountMinor),
            taxMinor: 0,
            totalMinor: toSafePaymobCents(finalTotals.totalMinor),
          } as any,
        });

        const newOrderId = Number(order.id);

        await tx.execute(sql`
          INSERT INTO payments (
            order_id, method, status, expected_amount_minor,
            captured_amount_minor, refunded_amount_minor, currency, created_at, updated_at
          )
          VALUES (
            ${newOrderId},
            ${input.paymentMethod},
            ${input.paymentMethod === "cod" ? "unpaid" : "pending"},
            ${finalTotals.totalMinor.toString()}::bigint,
            0,
            0,
            'EGP',
            NOW(),
            NOW()
          )
        `);

        await reserveOrderInventory(
          tx,
          [
            {
              productId: input.productId,
              variantId: input.variantId ?? undefined,
              quantity: input.quantity,
            },
          ],
          newOrderId,
          expiresAt,
          { createdById: user ? Number(user.id) : null },
        );

        await enqueueOutboxEvent(tx, "order.quick_created", {
          orderId: newOrderId,
          paymentMethod: input.paymentMethod,
          totalMinor: serializeMinor(finalTotals.totalMinor),
        });

        return { orderId: newOrderId, finalTotals };
      },
    );

    const displayTitle = input.locale === "en" ? snapshot.titleEn : snapshot.titleAr;
    const whatsappUrl = buildStoreOrderWhatsAppLink({
      orderId,
      totalMinor: finalTotals.totalMinor,
      productTitle: displayTitle,
      variantLabel,
      locale: input.locale,
    });

    return NextResponse.json(
      {
        orderId,
        productTitle: displayTitle,
        variantLabel,
        subtotalMinor: serializeMinor(finalTotals.subtotalMinor),
        shippingFeeMinor: serializeMinor(finalTotals.shippingFeeMinor),
        discountMinor: serializeMinor(finalTotals.discountMinor),
        totalMinor: serializeMinor(finalTotals.totalMinor),
        whatsappUrl,
        ...(guestAccess ? { guestAccessToken: guestAccess.rawToken } : {}),
      },
      { status: 201 },
    );
  } catch (err: any) {
    if (err instanceof InsufficientStockError) {
      return NextResponse.json(
        { message: err.message, code: "INSUFFICIENT_STOCK" },
        { status: 409 },
      );
    }
    if (err instanceof VariantConsistencyError) {
      return NextResponse.json({ message: err.message }, { status: 400 });
    }
    logger.error({ err }, "Quick order failed");
    return NextResponse.json(
      { message: "Could not place quick order" },
      { status: 500 },
    );
  }
}
