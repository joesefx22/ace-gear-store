import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireUser } from "@/lib/auth/get-current-user";
import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { logger } from "@/lib/core/logger";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { formatZodError, returnRequestCreateSchema } from "@/lib/core/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(
    `return-request:${ip}`,
    RATE_LIMITS.returnRequest,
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

  const parsed = returnRequestCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: formatZodError(parsed.error) },
      { status: 400 },
    );
  }

  const { orderId, reason, items } = parsed.data;
  const payload = await getPayload({ config: configPromise });

  try {
    const created = await withPayloadTransaction(
      payload as any,
      req,
      async (txReq, tx) => {
        const ordRes = await tx.execute(sql`
          SELECT id, customer_id, status, fulfillment_status
            FROM orders
           WHERE id = ${orderId}
           FOR UPDATE
        `);
        const order = ordRes.rows?.[0] as any;
        if (!order) {
          throw Object.assign(new Error("Order not found"), { statusCode: 404 });
        }
        if (Number(order.customer_id) !== Number(user.id)) {
          throw Object.assign(new Error("Forbidden"), { statusCode: 403 });
        }
        if (order.fulfillment_status !== "delivered") {
          throw Object.assign(
            new Error("Return requests can only be created after order delivery."),
            { statusCode: 409 },
          );
        }

        const orderItemsRes = await tx.execute(sql`
          SELECT id, product_id, variant_id, quantity
            FROM orders_items
           WHERE _parent_id = ${orderId}
        `);
        const orderItemsMap = new Map<string, any>(
          (orderItemsRes.rows ?? []).map((r: any) => [String(r.id), r]),
        );

        const priorReturnsRes = await tx.execute(sql`
          SELECT ri.order_item_id, COALESCE(SUM(ri.quantity), 0)::int AS returned_qty
            FROM return_requests_items ri
            JOIN return_requests rr ON rr.id = ri._parent_id
           WHERE rr.order_id = ${orderId}
             AND rr.status <> 'rejected'
           GROUP BY ri.order_item_id
        `);
        const alreadyReturnedMap = new Map<string, number>(
          (priorReturnsRes.rows ?? []).map((r: any) => [
            String(r.order_item_id),
            Number(r.returned_qty),
          ]),
        );

        const returnItemsInput: Array<{
          orderItemId: string;
          product: number;
          variant?: number;
          quantity: number;
        }> = [];

        for (const reqItem of items) {
          const orig = orderItemsMap.get(reqItem.orderItemId);
          if (!orig) {
            throw Object.assign(
              new Error(`Order item ${reqItem.orderItemId} does not belong to order #${orderId}`),
              { statusCode: 400 },
            );
          }

          const priorQty = alreadyReturnedMap.get(reqItem.orderItemId) ?? 0;
          const remainingReturnable = Number(orig.quantity) - priorQty;
          if (reqItem.quantity > remainingReturnable) {
            throw Object.assign(
              new Error(
                `Requested return qty (${reqItem.quantity}) exceeds remaining returnable qty (${remainingReturnable})`,
              ),
              { statusCode: 409 },
            );
          }

          alreadyReturnedMap.set(reqItem.orderItemId, priorQty + reqItem.quantity);

          returnItemsInput.push({
            orderItemId: reqItem.orderItemId,
            product: Number(orig.product_id),
            ...(orig.variant_id ? { variant: Number(orig.variant_id) } : {}),
            quantity: reqItem.quantity,
          });
        }

        const doc = await payload.create({
          collection: "return-requests",
          overrideAccess: true,
          req: txReq,
          data: {
            customer: Number(user.id),
            order: orderId,
            status: "requested",
            reason,
            items: returnItemsInput,
          } as any,
        });

        await logAudit(
          { payload, user: user as any, transactionID: txReq.transactionID },
          {
            action: "return_request.created",
            entity: "return-requests",
            entityId: String(doc.id),
            after: { orderId, itemCount: returnItemsInput.length },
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
    logger.error({ err, orderId }, "Return request creation failed");
    return NextResponse.json(
      { message: "Failed to submit return request" },
      { status: 500 },
    );
  }
}
