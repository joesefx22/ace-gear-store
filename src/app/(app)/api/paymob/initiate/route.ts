import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { getCurrentUser } from "@/lib/auth/get-current-user";
import { verifySecretToken } from "@/lib/auth/guest-tokens";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { logger } from "@/lib/core/logger";
import { parseMinorUnits, toSafePaymobCents } from "@/lib/core/money";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { assertPaymentAttemptTransition } from "@/lib/core/state-machines";
import { paymobInitiateRequestSchema } from "@/lib/core/validation";
import {
  PaymobGatewayError,
  buildPaymobCallbackUrls,
  createPaymobIntention,
} from "@/lib/payments/paymob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(
    `paymob-initiate:${ip}`,
    RATE_LIMITS.paymobInitiate,
  );
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = paymobInitiateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid orderId" }, { status: 400 });
  }

  const orderId = parsed.data.orderId;
  const guestToken = typeof body.guestToken === "string" ? body.guestToken : null;
  const user = await getCurrentUser(req);
  const payload = await getPayload({ config: configPromise });

  let claimed: {
    attemptId: number;
    internalReference: string;
    amountMinor: bigint;
    locale: "ar" | "en";
    customerName: string;
    customerEmail: string;
    customerPhone: string;
  };

  try {
    claimed = await withPayloadTransaction(payload as any, req, async (_txReq, tx) => {
      const ordRes = await tx.execute(sql`
        SELECT
          o.id,
          o.customer_id,
          o.guest_access_token_hash,
          o.guest_access_expires_at,
          o.guest_access_revoked_at,
          o.status,
          o.payment_method,
          o.locale_at_order,
          o.customer_name,
          o.customer_email,
          o.customer_phone,
          p.id AS payment_id,
          p.status AS payment_status,
          p.expected_amount_minor,
          p.captured_amount_minor
          FROM orders o
          JOIN payments p ON p.order_id = o.id
         WHERE o.id = ${orderId}
         FOR UPDATE OF o, p
      `);

      const row = ordRes.rows?.[0] as any;
      if (!row) {
        throw Object.assign(new Error("Order not found"), { statusCode: 404 });
      }

      const isAdmin = Boolean(user?.roles?.includes("admin"));
      const isOwner = Boolean(
        user && row.customer_id && Number(user.id) === Number(row.customer_id),
      );
      const guestValid =
        Boolean(guestToken) &&
        !row.guest_access_revoked_at &&
        row.guest_access_expires_at &&
        new Date(row.guest_access_expires_at) > new Date() &&
        verifySecretToken(guestToken, row.guest_access_token_hash);

      if (!isAdmin && !isOwner && !guestValid) {
        throw Object.assign(new Error("Forbidden"), { statusCode: 403 });
      }

      if (row.payment_method !== "paymob") {
        throw Object.assign(
          new Error("Order payment method is not Paymob"),
          { statusCode: 400 },
        );
      }

      if (row.status !== "pending_confirmation") {
        throw Object.assign(
          new Error("Order is not eligible for payment initiation"),
          { statusCode: 409 },
        );
      }

      if (BigInt(row.captured_amount_minor ?? 0) > 0n) {
        throw Object.assign(new Error("Order already has captured funds"), {
          statusCode: 409,
        });
      }

      const activeRes = await tx.execute(sql`
        SELECT id, status FROM payment_attempts
         WHERE order_id = ${orderId}
           AND status IN ('initiating', 'awaiting_gateway', 'ambiguous_timeout')
         LIMIT 1
      `);
      if (activeRes.rows?.[0]) {
        const existingStatus = (activeRes.rows[0] as any).status;
        throw Object.assign(
          new Error(
            existingStatus === "ambiguous_timeout"
              ? "Previous payment attempt is pending bank reconciliation. Please wait before retrying."
              : "A payment attempt is already active for this order.",
          ),
          { statusCode: 409 },
        );
      }

      const maxNumRes = await tx.execute(sql`
        SELECT COALESCE(MAX(attempt_number), 0)::int + 1 AS next_num
          FROM payment_attempts
         WHERE order_id = ${orderId}
      `);
      const attemptNumber = Number(maxNumRes.rows?.[0]?.next_num ?? 1);
      const internalReference = `ace-ord-${orderId}-att-${attemptNumber}`;
      const amountMinor = parseMinorUnits(row.expected_amount_minor);

      const attInsert = await tx.execute(sql`
        INSERT INTO payment_attempts (
          uid,
          payment_id,
          order_id,
          attempt_number,
          internal_reference,
          amount_minor,
          currency,
          status,
          expires_at,
          created_at,
          updated_at
        )
        VALUES (
          ${randomUUID()},
          ${Number(row.payment_id)},
          ${orderId},
          ${attemptNumber},
          ${internalReference},
          ${amountMinor.toString()}::bigint,
          'EGP',
          'initiating',
          NOW() + INTERVAL '15 minutes',
          NOW(),
          NOW()
        )
        RETURNING id
      `);

      return {
        attemptId: Number(attInsert.rows?.[0]?.id),
        internalReference,
        amountMinor,
        locale: (row.locale_at_order === "en" ? "en" : "ar") as "ar" | "en",
        customerName: String(row.customer_name ?? "Customer"),
        customerEmail: String(row.customer_email || "orders@acegearstore.com"),
        customerPhone: String(row.customer_phone ?? "+201000000000"),
      };
    });
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message ?? "Cannot initiate payment" },
      { status: err?.statusCode ?? 500 },
    );
  }

  try {
    const nameParts = claimed.customerName.trim().split(/\s+/);
    const { redirectionUrl, notificationUrl } = buildPaymobCallbackUrls(
      orderId,
      claimed.locale,
    );

    const intention = await createPaymobIntention({
      internalReference: claimed.internalReference,
      amountMinor: claimed.amountMinor,
      items: [
        {
          name: `Ace Gear Order #${orderId}`,
          amount: toSafePaymobCents(claimed.amountMinor),
          quantity: 1,
        },
      ],
      billingData: {
        first_name: nameParts[0] || "Customer",
        last_name: nameParts.slice(1).join(" ") || "AceGear",
        email: claimed.customerEmail,
        phone_number: claimed.customerPhone,
      },
      redirectionUrl,
      notificationUrl,
    });

    await payload.db.drizzle.execute(sql`
      UPDATE payment_attempts
         SET status = 'awaiting_gateway',
             paymob_intention_id = ${intention.paymobIntentionId},
             paymob_order_id = ${intention.paymobOrderId || null},
             updated_at = NOW()
       WHERE id = ${claimed.attemptId}
         AND status = 'initiating'
    `);

    return NextResponse.json({
      checkoutUrl: intention.checkoutUrl,
      internalReference: claimed.internalReference,
    });
  } catch (err) {
    const isDefinitive =
      err instanceof PaymobGatewayError && err.kind === "definitive_rejection";

    const nextStatus = isDefinitive ? "failed" : "ambiguous_timeout";
    assertPaymentAttemptTransition("initiating", nextStatus);

    await payload.db.drizzle.execute(sql`
      UPDATE payment_attempts
         SET status = ${nextStatus}, updated_at = NOW()
       WHERE id = ${claimed.attemptId}
         AND status = 'initiating'
    `);

    logger.error(
      { err, orderId, attemptId: claimed.attemptId, nextStatus },
      "Paymob initiation failed",
    );

    return NextResponse.json(
      {
        message: isDefinitive
          ? "Payment gateway rejected request"
          : "Payment status is pending verification. Please do not retry yet.",
        status: nextStatus,
      },
      { status: isDefinitive ? 400 : 503 },
    );
  }
}
