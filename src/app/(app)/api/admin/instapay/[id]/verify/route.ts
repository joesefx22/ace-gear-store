import { NextResponse } from "next/server";
import { getPayload } from "payload";
import { z } from "zod";

import configPromise from "@payload-config";

import { requireAdmin } from "@/lib/auth/get-current-user";
import { parseMinorUnits } from "@/lib/core/money";
import { formatZodError } from "@/lib/core/validation";
import {
  rejectInstaPayProof,
  verifyInstaPayProof,
} from "@/lib/payments/instapay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const verifyBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("verify"),
    bankStatementRef: z.string().trim().min(3).max(120),
    verifiedAmountMinor: z.union([z.string(), z.number()]).optional(),
  }),
  z.object({
    action: z.literal("reject"),
    rejectionReason: z.string().trim().min(5).max(500),
  }),
]);

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let admin;
  try {
    admin = await requireAdmin(req);
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
      { status: err?.statusCode ?? 403 },
    );
  }

  const { id } = await params;
  const proofId = Number(id);
  if (!Number.isSafeInteger(proofId) || proofId <= 0) {
    return NextResponse.json({ message: "Invalid proof ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = verifyBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const payload = await getPayload({ config: configPromise });

  try {
    if (parsed.data.action === "verify") {
      const outcome = await verifyInstaPayProof({
        payload,
        req,
        proofId,
        adminUserId: Number(admin.id),
        bankStatementRef: parsed.data.bankStatementRef,
        verifiedAmountMinor:
          parsed.data.verifiedAmountMinor !== undefined
            ? parseMinorUnits(parsed.data.verifiedAmountMinor)
            : undefined,
      });
      return NextResponse.json({ success: true, ...outcome });
    }

    await rejectInstaPayProof({
      payload,
      req,
      proofId,
      adminUserId: Number(admin.id),
      rejectionReason: parsed.data.rejectionReason,
    });
    return NextResponse.json({ success: true, status: "rejected" });
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message ?? "InstaPay action failed" },
      { status: err?.statusCode ?? 500 },
    );
  }
}
