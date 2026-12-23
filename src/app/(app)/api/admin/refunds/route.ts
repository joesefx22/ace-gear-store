import { NextResponse } from "next/server";
import { getPayload } from "payload";
import { z } from "zod";

import configPromise from "@payload-config";

import { requireAdmin } from "@/lib/auth/get-current-user";
import { parseMinorUnits } from "@/lib/core/money";
import { formatZodError } from "@/lib/core/validation";
import {
  completeManualRefund,
  createRefundRecord,
  executePaymobRefund,
} from "@/lib/payments/refunds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const refundActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    orderId: z.coerce.number().int().positive(),
    amountMinor: z.union([z.string(), z.number()]),
    reason: z.enum([
      "return",
      "late_payment_oversold",
      "duplicate_payment",
      "cancelled_order",
      "admin",
    ]),
    returnRequestId: z.coerce.number().int().positive().nullable().optional(),
    notes: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("execute_paymob"),
    refundId: z.coerce.number().int().positive(),
    providerTransactionRecordId: z.coerce.number().int().positive(),
  }),
  z.object({
    action: z.literal("complete_manual"),
    refundId: z.coerce.number().int().positive(),
    bankTransferReference: z.string().trim().min(3).max(120),
    provider: z.enum(["instapay", "cod_manual"]).default("instapay"),
  }),
]);

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin(req);
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
      { status: err?.statusCode ?? 403 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = refundActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const payload = await getPayload({ config: configPromise });

  try {
    const data = parsed.data;
    if (data.action === "create") {
      const res = await createRefundRecord({
        payload,
        req,
        orderId: data.orderId,
        amountMinor: parseMinorUnits(data.amountMinor),
        reason: data.reason,
        returnRequestId: data.returnRequestId ?? null,
        adminUserId: Number(admin.id),
        notes: data.notes,
      });
      return NextResponse.json({ success: true, ...res }, { status: 201 });
    }

    if (data.action === "execute_paymob") {
      const res = await executePaymobRefund({
        payload,
        req,
        refundId: data.refundId,
        providerTransactionRecordId: data.providerTransactionRecordId,
      });
      return NextResponse.json({ success: true, ...res });
    }

    await completeManualRefund({
      payload,
      req,
      refundId: data.refundId,
      bankTransferReference: data.bankTransferReference,
      provider: data.provider,
    });
    return NextResponse.json({ success: true, status: "succeeded" });
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message ?? "Refund action failed" },
      { status: err?.statusCode ?? 500 },
    );
  }
}
