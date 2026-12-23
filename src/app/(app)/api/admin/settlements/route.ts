import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireAdmin } from "@/lib/auth/get-current-user";
import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { parseMinorUnits } from "@/lib/core/money";
import {
  codSettlementBatchSchema,
  formatZodError,
} from "@/lib/core/validation";
import { recordCodSettlementBatch } from "@/lib/payments/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
      { status: err?.statusCode ?? 403 },
    );
  }

  const payload = await getPayload({ config: configPromise });
  const res = await payload.find({
    collection: "settlement-batches",
    sort: "-settledAt",
    limit: 25,
    depth: 0,
    overrideAccess: true,
  });

  return NextResponse.json({ docs: res.docs });
}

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

  const parsed = codSettlementBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const payload = await getPayload({ config: configPromise });

  try {
    const result = await withPayloadTransaction(
      payload as any,
      req,
      async (txReq, tx) => {
        const res = await recordCodSettlementBatch(tx, {
          provider: input.provider,
          batchReference: input.batchReference,
          bankStatementRef: input.bankStatementRef,
          receivedTotalMinor: parseMinorUnits(input.receivedTotalMinor),
          settledAt: input.settledAt ? new Date(input.settledAt) : new Date(),
          shipments: input.shipments.map((s) => ({
            shipmentId: s.shipmentId,
            settledAmountMinor: parseMinorUnits(s.settledAmountMinor),
          })),
        });

        await logAudit(
          { payload, user: admin as any, transactionID: txReq.transactionID },
          {
            action: "cod.settlement_batch_recorded",
            entity: "settlement-batches",
            entityId: String(res.batchId),
            after: {
              batchReference: input.batchReference,
              shipmentCount: input.shipments.length,
            },
          },
        );

        return res;
      },
    );

    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message ?? "Settlement failed" },
      { status: err?.statusCode ?? 500 },
    );
  }
}
