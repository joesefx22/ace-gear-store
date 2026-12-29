import { sql } from "@payloadcms/db-postgres/drizzle";
import { addDataAndFileToRequest } from "payload";

import type { CollectionOverride } from "@payloadcms/plugin-ecommerce/types";

import { isAdmin } from "@/cms/collections/base-fields";
import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  releaseOrderReservations,
  restoreConvertedOrderInventory,
} from "@/lib/core/inventory";
import { computeOrderTotals, parseMinorUnits, serializeMinor } from "@/lib/core/money";
import {
  assertFulfillmentTransition,
  assertOrderTransition,
  type CancellationReason,
  type FulfillmentStatus,
  type OrderStatus,
} from "@/lib/core/state-machines";

export const Orders: CollectionOverride = ({ defaultCollection }) => ({
  ...defaultCollection,
  admin: {
    ...(defaultCollection.admin ?? {}),
    group: "الطلبات",
    hidden: true,
    useAsTitle: "customerName",
    defaultColumns: [
      "id",
      "customerName",
      "customerPhone",
      "status",
      "fulfillmentStatus",
      "paymentMethod",
      "totalMinor",
      "createdAt",
    ],
  },
  access: {
    read: ({ req }) =>
      !req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } },
    create: () => false,
    update: isAdmin,
    delete: () => false,
    admin: isAdmin,
  },
  fields: [
    { name: "customer", type: "relationship", relationTo: "users", required: false, index: true, admin: { position: "sidebar", readOnly: true } },
    { name: "guestAccessTokenHash", type: "text", unique: true, admin: { hidden: true, readOnly: true }, access: { read: ({ req }) => isAdmin({ req }) } },
    { name: "guestAccessExpiresAt", type: "date", admin: { hidden: true, readOnly: true }, access: { read: ({ req }) => isAdmin({ req }) } },
    { name: "guestAccessRevokedAt", type: "date", admin: { hidden: true, readOnly: true }, access: { read: ({ req }) => isAdmin({ req }) } },
    { name: "status", type: "select", required: true, defaultValue: "pending_confirmation", options: ["pending_confirmation", "confirmed", "cancelled", "exception"], admin: { position: "sidebar", readOnly: true } },
    { name: "cancellationReason", type: "select", options: ["reservation_expired", "customer_cancelled", "admin_cancelled", "payment_failed"], admin: { position: "sidebar", readOnly: true } },
    { name: "fulfillmentStatus", type: "select", required: true, defaultValue: "unfulfilled", options: ["unfulfilled", "preparing", "ready", "shipped", "delivered", "failed"], admin: { position: "sidebar", readOnly: true } },
    { name: "paymentMethod", type: "select", required: true, options: ["cod", "instapay", "paymob"], admin: { position: "sidebar", readOnly: true } },
    { name: "localeAtOrder", type: "select", required: true, defaultValue: "ar", options: ["ar", "en"], admin: { position: "sidebar", readOnly: true } },
    { name: "OrderView", type: "ui", admin: { position: "sidebar", components: { Field: "@/features/admin/order-view#OrderView" } } },
    { name: "customerName", type: "text", required: true },
    { name: "customerPhone", type: "text", required: true },
    { name: "customerEmail", type: "email", required: false },
    { name: "shippingAddressSnapshot", type: "json", required: true, admin: { readOnly: true } },
    {
      name: "items",
      type: "array",
      required: true,
      admin: { readOnly: true },
      fields: [
        { name: "product", type: "relationship", relationTo: "products", required: true },
        { name: "variant", type: "relationship", relationTo: "variants", required: false },
        { name: "productSnapshot", type: "json", required: true },
        { name: "quantity", type: "number", required: true, min: 1 },
        { name: "unitPriceMinor", type: "number", required: true, min: 0 },
        { name: "discountMinor", type: "number", required: true, defaultValue: 0, min: 0 },
        { name: "lineTotalMinor", type: "number", required: true, min: 0 },
      ],
    },
    { name: "subtotalMinor", type: "number", required: true, min: 0, admin: { readOnly: true } },
    { name: "shippingFeeMinor", type: "number", required: true, defaultValue: 0, min: 0, admin: { readOnly: true } },
    { name: "discountMinor", type: "number", required: true, defaultValue: 0, min: 0, admin: { readOnly: true } },
    { name: "taxMinor", type: "number", required: true, defaultValue: 0, min: 0, admin: { readOnly: true } },
    { name: "totalMinor", type: "number", required: true, min: 0, admin: { readOnly: true } },
  ],
  endpoints: [
    {
      path: "/:id/status",
      method: "post",
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: "Forbidden" }, { status: 403 });
        await addDataAndFileToRequest(req);
        const id = Number(req.routeParams?.id);
        const nextStatus = req.data?.status as OrderStatus | undefined;
        const cancellationReason = (req.data?.cancellationReason ?? "admin_cancelled") as CancellationReason;
        if (!Number.isSafeInteger(id) || id <= 0 || !nextStatus) {
          return Response.json({ message: "Invalid input" }, { status: 400 });
        }

        try {
          const updated = await withPayloadTransaction(req.payload as any, req, async (txReq, tx) => {
            // Lock order row FOR UPDATE to prevent concurrent status/fulfillment/webhook races
            const lockRes = await tx.execute(sql`
              SELECT id, status, fulfillment_status, cancellation_reason
                FROM orders WHERE id = ${id} FOR UPDATE
            `);
            const locked = lockRes.rows?.[0] as any;
            if (!locked) throw Object.assign(new Error("Order not found"), { statusCode: 404 });

            assertOrderTransition(locked.status as OrderStatus, nextStatus, {
              fulfillmentStatus: locked.fulfillment_status as FulfillmentStatus,
              cancellationReason: locked.cancellation_reason,
            });

            const patch: Record<string, unknown> = { status: nextStatus };
            const adminId = req.user?.id ? Number(req.user.id) : null;
            if (nextStatus === "cancelled") {
              patch.cancellationReason = cancellationReason;
              await releaseOrderReservations(tx, id, "released", adminId);
              // If order was confirmed (reservations already converted to sale before dispatch), restore on_hand stock
              if (locked.status === "confirmed") {
                await restoreConvertedOrderInventory(tx, id, adminId);
              }
            }

            const doc = await req.payload.update({
              collection: "orders",
              id: String(id),
              data: patch as any,
              overrideAccess: true,
              req: txReq,
            });

            await logAudit(txReq, {
              action: "order.status_changed",
              entity: "orders",
              entityId: String(id),
              before: { status: locked.status },
              after: patch,
            });
            return doc;
          });
          return Response.json({ doc: updated });
        } catch (err: any) {
          return Response.json(
            { message: err?.message ?? "Status update failed" },
            { status: err?.statusCode ?? 400 },
          );
        }
      },
    },
    {
      path: "/:id/fulfillment",
      method: "post",
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: "Forbidden" }, { status: 403 });
        await addDataAndFileToRequest(req);
        const id = Number(req.routeParams?.id);
        const nextFulfillment = req.data?.fulfillmentStatus as FulfillmentStatus | undefined;
        if (!Number.isSafeInteger(id) || id <= 0 || !nextFulfillment) {
          return Response.json({ message: "Invalid input" }, { status: 400 });
        }

        try {
          const updated = await withPayloadTransaction(req.payload as any, req, async (txReq, tx) => {
            const lockRes = await tx.execute(sql`
              SELECT id, status, fulfillment_status FROM orders WHERE id = ${id} FOR UPDATE
            `);
            const locked = lockRes.rows?.[0] as any;
            if (!locked) throw Object.assign(new Error("Order not found"), { statusCode: 404 });

            assertFulfillmentTransition(
              locked.fulfillment_status as FulfillmentStatus,
              nextFulfillment,
              { orderStatus: locked.status as OrderStatus },
            );

            const doc = await req.payload.update({
              collection: "orders",
              id: String(id),
              data: { fulfillmentStatus: nextFulfillment } as any,
              overrideAccess: true,
              req: txReq,
            });

            await logAudit(txReq, {
              action: "order.fulfillment_changed",
              entity: "orders",
              entityId: String(id),
              before: { fulfillmentStatus: locked.fulfillment_status },
              after: { fulfillmentStatus: nextFulfillment },
            });
            return doc;
          });
          return Response.json({ doc: updated });
        } catch (err: any) {
          return Response.json(
            { message: err?.message ?? "Fulfillment update failed" },
            { status: err?.statusCode ?? 400 },
          );
        }
      },
    },
    {
      path: "/:id/adjust-price",
      method: "post",
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: "Forbidden" }, { status: 403 });
        await addDataAndFileToRequest(req);
        const id = Number(req.routeParams?.id);
        const incoming = req.data?.items;
        if (!Number.isSafeInteger(id) || id <= 0 || !Array.isArray(incoming)) {
          return Response.json({ message: "Invalid input" }, { status: 400 });
        }

        try {
          const updated = await withPayloadTransaction(req.payload as any, req, async (txReq, tx) => {
            const lockRes = await tx.execute(sql`
              SELECT o.id, p.id AS payment_id, p.status AS payment_status, p.captured_amount_minor
                FROM orders o
                LEFT JOIN payments p ON p.order_id = o.id
               WHERE o.id = ${id}
               FOR UPDATE OF o, p
            `);
            const locked = lockRes.rows?.[0] as any;
            if (!locked) throw Object.assign(new Error("Order not found"), { statusCode: 404 });

            if (
              locked.payment_id &&
              ((locked.payment_status !== "unpaid" && locked.payment_status !== "pending") ||
                BigInt(locked.captured_amount_minor ?? 0) > 0n)
            ) {
              throw Object.assign(
                new Error("Cannot adjust price after payment has been captured."),
                { statusCode: 409 },
              );
            }

            const order = (await req.payload.findByID({
              collection: "orders",
              id: String(id),
              depth: 0,
              overrideAccess: true,
              req: txReq,
            })) as any;

            const newItems = (order.items ?? []).map((orig: any) => {
              const patch = incoming.find(
                (x: any) => x.id === orig.id || Number(x.product) === Number(orig.product),
              );
              if (!patch || patch.unitPriceMinor === undefined) return orig;
              const unitPriceMinor = parseMinorUnits(patch.unitPriceMinor);
              return {
                ...orig,
                unitPriceMinor: Number(unitPriceMinor),
                lineTotalMinor: Number(unitPriceMinor * BigInt(Number(orig.quantity))),
              };
            });

            const totals = computeOrderTotals({
              items: newItems.map((i: any) => ({
                unitPriceMinor: parseMinorUnits(i.unitPriceMinor),
                quantity: Number(i.quantity),
              })),
              shippingFeeMinor: parseMinorUnits(order.shippingFeeMinor ?? 0),
              discountMinor: parseMinorUnits(order.discountMinor ?? 0),
              taxMinor: parseMinorUnits(order.taxMinor ?? 0),
            });

            const doc = await req.payload.update({
              collection: "orders",
              id: String(id),
              data: {
                items: newItems,
                subtotalMinor: Number(totals.subtotalMinor),
                totalMinor: Number(totals.totalMinor),
              } as any,
              overrideAccess: true,
              req: txReq,
            });

            if (locked.payment_id) {
              await tx.execute(sql`
                UPDATE payments
                   SET expected_amount_minor = ${totals.totalMinor.toString()}::bigint,
                       updated_at = NOW()
                 WHERE id = ${Number(locked.payment_id)}
              `);
            }

            await logAudit(txReq, {
              action: "order.price_adjusted",
              entity: "orders",
              entityId: String(id),
              before: { totalMinor: String(order.totalMinor) },
              after: { totalMinor: serializeMinor(totals.totalMinor) },
            });
            return doc;
          });
          return Response.json({ doc: updated });
        } catch (err: any) {
          return Response.json(
            { message: err?.message ?? "Price adjustment failed" },
            { status: err?.statusCode ?? 400 },
          );
        }
      },
    },
  ],
  // Notifications are dispatched strictly via the Transactional Outbox (process-outbox.ts)
  // AFTER commit & successful reserveOrderInventory — NEVER synchronously inside afterChange.
  hooks: {
    ...(defaultCollection.hooks ?? {}),
  },
});
