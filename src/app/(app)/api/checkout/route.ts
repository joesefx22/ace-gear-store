import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import type { OrderItemSnapshot, ShippingAddressSnapshot } from "@/lib/core/types";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import {
  GUEST_CART_COOKIE,
  GUEST_ORDER_TOKEN_TTL_MS,
  generateSecretToken,
  readCookieFromHeader,
  verifySecretToken,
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
import { checkoutRequestSchema, formatZodError } from "@/lib/core/validation";
import { allocateInstaPayDiscountMinor } from "@/lib/payments/instapay-unique";
import { enqueueOutboxEvent } from "@/lib/payments/ledger";
import { getShippingProvider } from "@/lib/shipping";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`checkout:${ip}`, RATE_LIMITS.checkout);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const { cartId, paymentMethod, locale, customerEmail, shippingAddress } =
    parsed.data;

  const user = await getCurrentUser(req);
  const guestCartToken = readCookieFromHeader(
    req.headers.get("cookie"),
    GUEST_CART_COOKIE,
  );

  const payload = await getPayload({ config: configPromise });

  const cart = (await payload
    .findByID({
      collection: "carts",
      id: String(cartId),
      depth: 0,
      overrideAccess: true,
    })
    .catch(() => null)) as any;

  if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
    return NextResponse.json({ message: "Cart is empty" }, { status: 400 });
  }

  const cartCustomerId =
    typeof cart.customer === "object" && cart.customer !== null
      ? Number(cart.customer.id)
      : Number(cart.customer || 0);

  if (cartCustomerId > 0) {
    if (!user || Number(user.id) !== cartCustomerId) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }
  } else {
    if (!verifySecretToken(guestCartToken, cart.guestSecretHash)) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const rawEntries = cart.items.map((item: any) => {
      const productId =
        typeof item.product === "object" && item.product !== null
          ? Number(item.product.id)
          : Number(item.product);
      const variantId =
        typeof item.variant === "object" && item.variant !== null
          ? Number(item.variant.id)
          : Number(item.variant || 0);
      const quantity = Number(item.quantity);

      if (!Number.isSafeInteger(productId) || productId <= 0) {
        throw new VariantConsistencyError("Invalid product in cart");
      }
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new VariantConsistencyError("Invalid item quantity");
      }
      return { productId, variantId: variantId || null, quantity };
    });

    const uniqueProductIds = [...new Set<number>(rawEntries.map((e: any) => e.productId))];
    const uniqueVariantIds = [
      ...new Set<number>(
        rawEntries
          .map((e: any) => e.variantId)
          .filter((v: any): v is number => v !== null),
      ),
    ];

    const [productsAr, productsEn, variantsRes] = await Promise.all([
      payload.find({
        collection: "products",
        locale: "ar",
        depth: 1,
        limit: uniqueProductIds.length,
        pagination: false,
        overrideAccess: true,
        where: { id: { in: uniqueProductIds } },
      }),
      payload.find({
        collection: "products",
        locale: "en",
        depth: 0,
        limit: uniqueProductIds.length,
        pagination: false,
        overrideAccess: true,
        where: { id: { in: uniqueProductIds } },
      }),
      uniqueVariantIds.length > 0
        ? payload.find({
            collection: "variants",
            depth: 1,
            limit: uniqueVariantIds.length,
            pagination: false,
            overrideAccess: true,
            where: { id: { in: uniqueVariantIds } },
          })
        : Promise.resolve({ docs: [] }),
    ]);

    const prodArMap = new Map<number, any>(
      productsAr.docs.map((p: any) => [Number(p.id), p]),
    );
    const prodEnMap = new Map<number, any>(
      productsEn.docs.map((p: any) => [Number(p.id), p]),
    );
    const varMap = new Map<number, any>(
      variantsRes.docs.map((v: any) => [Number(v.id), v]),
    );

    const orderItemsInput: Array<{
      product: number;
      variant?: number;
      productSnapshot: OrderItemSnapshot;
      quantity: number;
      unitPriceMinor: number;
      discountMinor: number;
      lineTotalMinor: number;
    }> = [];

    const pricingLines: Array<{ unitPriceMinor: bigint; quantity: number }> = [];

    for (const entry of rawEntries) {
      const pAr = prodArMap.get(entry.productId);
      const pEn = prodEnMap.get(entry.productId);
      if (!pAr || pAr._status !== "published") {
        throw Object.assign(
          new Error("One or more products are no longer available"),
          { statusCode: 400 },
        );
      }

      const usesVariants = Boolean(pAr.enableVariants);
      if (usesVariants !== Boolean(entry.variantId)) {
        throw new VariantConsistencyError(
          `Product #${entry.productId} variant mismatch`,
        );
      }

      let variant: any = null;
      if (entry.variantId) {
        variant = varMap.get(entry.variantId);
        if (!variant) {
          throw new VariantConsistencyError(`Variant #${entry.variantId} not found`);
        }
        const ownerProductId =
          typeof variant.product === "object" && variant.product !== null
            ? Number(variant.product.id)
            : Number(variant.product);
        if (ownerProductId !== entry.productId) {
          throw new VariantConsistencyError("Variant does not belong to product");
        }
      }

      const unitPriceMinor = parseMinorUnits(
        variant ? variant.priceMinor : pAr.priceMinor,
      );
      const lineTotalMinor = multiplyMinorByQty(unitPriceMinor, entry.quantity);

      const brandCanonical =
        typeof pAr.brand === "object" && pAr.brand !== null
          ? String(pAr.brand.canonicalName ?? "")
          : "";
      const primaryMedia =
        typeof pAr.primaryImage === "object" && pAr.primaryImage !== null
          ? pAr.primaryImage
          : null;

      const variantLabel = variant?.options
        ? (variant.options as any[])
            .map((o) => (typeof o === "object" && o?.label ? String(o.label) : null))
            .filter(Boolean)
            .join(" / ") || null
        : null;

      const snapshot: OrderItemSnapshot = {
        productId: entry.productId,
        variantId: entry.variantId,
        sku: variant?.sku ?? null,
        titleAr: String(pAr.title ?? ""),
        titleEn: String(pEn?.title ?? pAr.title ?? ""),
        brandCanonical,
        variantLabel,
        condition: pAr.condition ?? "new",
        conditionGrade: pAr.conditionGrade ?? null,
        imageUrl: primaryMedia?.url ?? null,
        mediaAssetId: primaryMedia?.id ? Number(primaryMedia.id) : null,
      };

      pricingLines.push({ unitPriceMinor, quantity: entry.quantity });
      orderItemsInput.push({
        product: entry.productId,
        ...(entry.variantId ? { variant: entry.variantId } : {}),
        productSnapshot: snapshot,
        quantity: entry.quantity,
        unitPriceMinor: toSafePaymobCents(unitPriceMinor),
        discountMinor: 0,
        lineTotalMinor: toSafePaymobCents(lineTotalMinor),
      });
    }

    const preliminarySubtotal = pricingLines.reduce(
      (sum, l) => sum + multiplyMinorByQty(l.unitPriceMinor, l.quantity),
      0n,
    );

    const shippingProvider = getShippingProvider();
    const rateQuote = shippingProvider.calculateRate
      ? await shippingProvider.calculateRate({
          governorateCode: shippingAddress.governorateCode,
          subtotalMinor: preliminarySubtotal,
          locale,
        })
      : {
          governorateCode: shippingAddress.governorateCode,
          governorateName: shippingAddress.governorateCode,
          feeMinor: 8500n,
          freeShippingApplied: false,
          estimatedDays: "2-4 business days",
        };

    const totals = computeOrderTotals({
      items: pricingLines,
      shippingFeeMinor: rateQuote.feeMinor,
      discountMinor: 0n,
      taxMinor: 0n,
    });

    const addressSnapshot: ShippingAddressSnapshot = {
      fullName: shippingAddress.fullName,
      phone: shippingAddress.phone,
      governorateCode: rateQuote.governorateCode,
      governorateName: rateQuote.governorateName,
      addressLine1: shippingAddress.addressLine1,
      addressLine2: shippingAddress.addressLine2 ?? null,
      city: shippingAddress.city ?? null,
      country: "EG",
      notes: shippingAddress.notes ?? null,
    };

    const isGuest = !user;
    const guestAccess = isGuest ? generateSecretToken() : null;
    const expiresAt = new Date(
      Date.now() + RESERVATION_TTL_MINUTES[paymentMethod] * 60 * 1000,
    );

    const outcome = await withPayloadTransaction(
      payload as any,
      req,
      async (txReq, tx) => {
        const instapayDiscountMinor =
          paymentMethod === "instapay"
            ? await allocateInstaPayDiscountMinor(tx, totals.totalMinor)
            : 0n;
        const finalTotals = computeOrderTotals({
          items: pricingLines,
          shippingFeeMinor: rateQuote.feeMinor,
          discountMinor: instapayDiscountMinor,
          taxMinor: 0n,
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
            paymentMethod,
            localeAtOrder: locale,
            customerName: shippingAddress.fullName,
            customerPhone: shippingAddress.phone,
            customerEmail: customerEmail ?? user?.email ?? undefined,
            shippingAddressSnapshot: addressSnapshot,
            items: orderItemsInput,
            subtotalMinor: toSafePaymobCents(finalTotals.subtotalMinor),
            shippingFeeMinor: toSafePaymobCents(finalTotals.shippingFeeMinor),
            discountMinor: toSafePaymobCents(finalTotals.discountMinor),
            taxMinor: toSafePaymobCents(finalTotals.taxMinor),
            totalMinor: toSafePaymobCents(finalTotals.totalMinor),
          } as any,
        });

        const orderId = Number(order.id);

        await tx.execute(sql`
          INSERT INTO payments (
            order_id,
            method,
            status,
            expected_amount_minor,
            captured_amount_minor,
            refunded_amount_minor,
            currency,
            created_at,
            updated_at
          )
          VALUES (
            ${orderId},
            ${paymentMethod},
            ${paymentMethod === "cod" ? "unpaid" : "pending"},
            ${finalTotals.totalMinor.toString()}::bigint,
            0,
            0,
            'EGP',
            NOW(),
            NOW()
          )
        `);

        await reserveOrderInventory(tx, rawEntries, orderId, expiresAt, {
          createdById: user ? Number(user.id) : null,
        });

        await payload.update({
          collection: "carts",
          id: String(cartId),
          overrideAccess: true,
          req: txReq,
          data: { items: [] } as any,
        });

        await enqueueOutboxEvent(tx, "order.created", {
          orderId,
          paymentMethod,
          totalMinor: serializeMinor(finalTotals.totalMinor),
        });

        return { orderId, finalTotals };
      },
    );

    return NextResponse.json(
      {
        orderId: outcome.orderId,
        paymentMethod,
        subtotalMinor: serializeMinor(outcome.finalTotals.subtotalMinor),
        shippingFeeMinor: serializeMinor(outcome.finalTotals.shippingFeeMinor),
        discountMinor: serializeMinor(outcome.finalTotals.discountMinor),
        totalMinor: serializeMinor(outcome.finalTotals.totalMinor),
        reservationExpiresAt: expiresAt.toISOString(),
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
    if (err?.statusCode) {
      return NextResponse.json(
        { message: err.message },
        { status: err.statusCode },
      );
    }

    logger.error({ err }, "Checkout failed");
    return NextResponse.json({ message: "Checkout failed" }, { status: 500 });
  }
}
