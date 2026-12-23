import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireAdmin } from "@/lib/auth/get-current-user";
import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import { convertOrderReservationsToSale } from "@/lib/core/inventory";
import { logger } from "@/lib/core/logger";
import { parseMinorUnits } from "@/lib/core/money";
import { recordCodCollection } from "@/lib/payments/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  const orderId = Number(id);
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ message: "Invalid order ID" }, { status: 400 });
  }

  const payload = await getPayload({ config: configPromise });

  try {
    const result = await withPayloadTransaction(
      payload as any,
      req,
      async (txReq, tx) => {
        const ordRes = await tx.execute(sql`
          SELECT o.id, o.status, o.fulfillment_status, o.payment_method, o.total_minor,
                 p.id AS payment_id, p.status AS payment_status, p.captured_amount_minor
            FROM orders o
            JOIN payments p ON p.order_id = o.id
           WHERE o.id = ${orderId}
           FOR UPDATE OF o, p
        `);
        const row = ordRes.rows?.[0] as any;
        if (!row) {
          throw Object.assign(new Error("Order not found"), { statusCode: 404 });
        }
        if (row.status === "cancelled" || row.status === "exception") {
          throw Object.assign(
            new Error(`Cannot mark order in status "${row.status}" as sold`),
            { statusCode: 409 },
          );
        }

        const convertedReservations = await convertOrderReservationsToSale(
          tx,
          orderId,
          { createdById: Number(admin.id), reason: "admin_marked_sold" },
        );

        const expectedTotal = parseMinorUnits(row.total_minor);
        const alreadyCaptured = parseMinorUnits(row.captured_amount_minor);

        if (row.payment_method === "cod" && alreadyCaptured < expectedTotal) {
          const shipRes = await tx.execute(sql`
            SELECT id FROM shipments WHERE order_id = ${orderId} ORDER BY id DESC LIMIT 1 FOR UPDATE
          `);
          let shipmentId = shipRes.rows?.[0] ? Number((shipRes.rows[0] as any).id) : 0;

          if (!shipmentId) {
            const ins = await tx.execute(sql`
              INSERT INTO shipments (
                order_id, provider, tracking_number, status,
                cod_expected_minor, cod_settled_minor, created_at, updated_at
              )
              VALUES (
                ${orderId},
                'manual',
                ${`ACE-MAN-${orderId}`},
                'delivered',
                ${expectedTotal.toString()}::bigint,
                0,
                NOW(),
                NOW()
              )
              RETURNING id
            `);
            shipmentId = Number(ins.rows?.[0]?.id);
          }

          const remainingToCollect = expectedTotal - alreadyCaptured;
          await recordCodCollection(tx, {
            shipmentId,
            collectedAmountMinor: remainingToCollect,
            provider: "cod_manual",
            providerReference: `admin-sold-${orderId}`,
          });
        }

        await tx.execute(sql`
          UPDATE orders
             SET status = 'confirmed',
                 fulfillment_status = 'delivered',
                 updated_at = NOW()
           WHERE id = ${orderId}
        `);

        await logAudit(
          { payload, user: admin as any, transactionID: txReq.transactionID },
          {
            action: "order.marked_sold",
            entity: "orders",
            entityId: String(orderId),
            before: {
              status: row.status,
              fulfillmentStatus: row.fulfillment_status,
              paymentStatus: row.payment_status,
            },
            after: {
              status: "confirmed",
              fulfillmentStatus: "delivered",
              convertedReservations,
            },
          },
        );

        return { orderId, convertedReservations };
      },
    );

    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    if (err?.statusCode) {
      return NextResponse.json(
        { message: err.message },
        { status: err.statusCode },
      );
    }
    logger.error({ err, orderId }, "Mark order sold failed");
    return NextResponse.json(
      { message: "Failed to mark order as sold" },
      { status: 500 },
    );
  }
}
