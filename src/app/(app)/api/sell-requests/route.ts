import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireUser } from "@/lib/auth/get-current-user";
import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { logger } from "@/lib/core/logger";
import { parseMinorUnits, toSafePaymobCents } from "@/lib/core/money";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { formatZodError, sellRequestCreateSchema } from "@/lib/core/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(
    `sell-request:${ip}`,
    RATE_LIMITS.sellRequest,
  );
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  let user;
  try {
    user = await requireUser(req);
  } catch {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = sellRequestCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const uniqueMediaIds = [...new Set(input.privateMediaIds)];
  if (uniqueMediaIds.length < 5) {
    return NextResponse.json(
      { message: "At least 5 distinct uploaded photos are required." },
      { status: 400 },
    );
  }

  const askingPriceMinor = parseMinorUnits(input.askingPriceMinor);
  const payload = await getPayload({ config: configPromise });

  try {
    const created = await withPayloadTransaction(
      payload as any,
      req,
      async (txReq, tx) => {
        const idList = sql.join(
          uniqueMediaIds.map((id) => sql`${id}`),
          sql`, `,
        );

        const mediaRes = await tx.execute(sql`
          SELECT id, owner_user_id, sell_request_id
            FROM private_sell_request_media
           WHERE id IN (${idList})
           FOR UPDATE
        `);

        const rows = mediaRes.rows ?? [];
        if (rows.length !== uniqueMediaIds.length) {
          throw Object.assign(
            new Error("One or more uploaded photos were not found."),
            { statusCode: 400 },
          );
        }

        for (const r of rows as any[]) {
          if (Number(r.owner_user_id) !== Number(user.id)) {
            throw Object.assign(new Error("Forbidden photo reference"), {
              statusCode: 403,
            });
          }
          if (r.sell_request_id !== null && r.sell_request_id !== undefined) {
            throw Object.assign(
              new Error("One or more photos are already attached to another sell request."),
              { statusCode: 409 },
            );
          }
        }

        const doc = await payload.create({
          collection: "sell-requests",
          overrideAccess: true,
          req: txReq,
          data: {
            customer: Number(user.id),
            title: input.title,
            ...(input.brandId ? { brand: input.brandId } : {}),
            ...(input.customBrandText ? { customBrandText: input.customBrandText } : {}),
            sportType: input.sportType,
            productType: input.productType,
            condition: input.condition,
            ...(input.condition === "used" && input.conditionGrade
              ? { conditionGrade: input.conditionGrade }
              : {}),
            phone: input.phone,
            description: input.description,
            askingPriceMinor: toSafePaymobCents(askingPriceMinor),
            currency: "EGP",
            status: "submitted",
            ownershipAccepted: false,
          } as any,
        });

        await tx.execute(sql`
          UPDATE private_sell_request_media
             SET sell_request_id = ${Number(doc.id)}, updated_at = NOW()
           WHERE id IN (${idList})
             AND owner_user_id = ${Number(user.id)}
             AND sell_request_id IS NULL
        `);

        await logAudit(
          { payload, user: user as any, transactionID: txReq.transactionID },
          {
            action: "sell_request.submitted",
            entity: "sell-requests",
            entityId: String(doc.id),
            after: {
              askingPriceMinor: askingPriceMinor.toString(),
              photoCount: uniqueMediaIds.length,
            },
          },
        );

        return doc;
      },
    );

    return NextResponse.json({ doc: created }, { status: 201 });
  } catch (err: any) {
    if (err?.statusCode) {
      return NextResponse.json(
        { message: err.message },
        { status: err.statusCode },
      );
    }
    logger.error({ err, userId: user.id }, "Sell request creation failed");
    return NextResponse.json(
      { message: "Failed to submit sell request" },
      { status: 500 },
    );
  }
}
