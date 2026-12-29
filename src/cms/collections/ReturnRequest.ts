import { sql } from "@payloadcms/db-postgres/drizzle";
import { addDataAndFileToRequest } from "payload";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";
import { logAudit } from "@/lib/core/audit";
import { withPayloadTransaction } from "@/lib/core/db/transaction";
import {
  receiveUnitToQuarantine,
  resolveQuarantinedUnit,
} from "@/lib/core/inventory";

const RETURN_STATUS_FLOW: Record<string, readonly string[]> = {
  requested: ["approved", "rejected"],
  approved: ["item_received", "rejected"],
  item_received: ["inspected"],
  inspected: ["closed"],
  rejected: [],
  closed: [],
};

export const ReturnRequest: CollectionConfig = {
  slug: "return-requests",
  admin: {
    hidden: true,
    useAsTitle: "id",
    group: "الطلبات",
    defaultColumns: ["id", "order", "customer", "status", "createdAt"],
  },
  access: {
    read: ({ req }) =>
      !req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } },
    create: () => false,
    update: isAdmin,
    delete: () => false,
    admin: isAdmin,
  },
  endpoints: [
    {
      path: "/:id/status",
      method: "post",
      handler: async (req) => {
        if (!isAdmin({ req })) {
          return Response.json({ message: "Forbidden" }, { status: 403 });
        }
        await addDataAndFileToRequest(req);
        const id = Number(req.routeParams?.id);
        const nextStatus = req.data?.status;
        if (!Number.isSafeInteger(id) || id <= 0 || typeof nextStatus !== "string") {
          return Response.json({ message: "Invalid input" }, { status: 400 });
        }

        try {
          const updated = await withPayloadTransaction(req.payload as any, req, async (txReq, tx) => {
            const lockRes = await tx.execute(sql`
              SELECT id, status FROM return_requests WHERE id = ${id} FOR UPDATE
            `);
            const locked = lockRes.rows?.[0] as any;
            if (!locked) {
              throw Object.assign(new Error("Return request not found"), { statusCode: 404 });
            }

            const allowed = RETURN_STATUS_FLOW[locked.status] ?? [];
            if (!allowed.includes(nextStatus)) {
              throw Object.assign(
                new Error(`Invalid return transition: ${locked.status} -> ${nextStatus}`),
                { statusCode: 409 },
              );
            }

            const itemsRes = await tx.execute(sql`
              SELECT id, order_item_id, product_id, variant_id, quantity, inspection_outcome
                FROM return_requests_items
               WHERE _parent_id = ${id}
               ORDER BY _order ASC
            `);
            const items = (itemsRes.rows ?? []) as any[];
            const adminId = req.user?.id ? Number(req.user.id) : null;

            if (nextStatus === "item_received") {
              for (const item of items) {
                await receiveUnitToQuarantine(tx, {
                  productId: Number(item.product_id),
                  variantId: item.variant_id ? Number(item.variant_id) : null,
                  quantity: Number(item.quantity),
                  movementType: "return_intake",
                  idempotencyKey: `return_intake:rr:${id}:item:${item.id}`,
                  referenceType: "return_request",
                  referenceId: String(id),
                  createdById: adminId,
                });
              }
            }

            const incomingOutcomes: Array<{
              id?: string;
              orderItemId?: string;
              inspectionOutcome?: "restockable" | "damaged" | "regrade";
              inspectionNotes?: string;
            }> = Array.isArray(req.data?.items) ? req.data.items : [];

            if (nextStatus === "inspected") {
              for (const item of items) {
                const override = incomingOutcomes.find(
                  (x) => x.id === item.id || x.orderItemId === item.order_item_id,
                );
                const outcome = override?.inspectionOutcome ?? item.inspection_outcome;
                if (outcome !== "restockable" && outcome !== "damaged" && outcome !== "regrade") {
                  throw Object.assign(
                    new Error(`inspectionOutcome is required for return item ${item.id}`),
                    { statusCode: 400 },
                  );
                }

                await tx.execute(sql`
                  UPDATE return_requests_items
                     SET inspection_outcome = ${outcome},
                         inspection_notes = COALESCE(${override?.inspectionNotes ?? null}, inspection_notes)
                   WHERE id = ${item.id}
                `);

                // For regrade, units stay in quarantine until admin creates a new used SKU or resolves manually;
                // restockable and damaged resolve immediately via atomic quarantine ledger.
                if (outcome === "restockable" || outcome === "damaged") {
                  await resolveQuarantinedUnit(tx, {
                    productId: Number(item.product_id),
                    variantId: item.variant_id ? Number(item.variant_id) : null,
                    quantity: Number(item.quantity),
                    outcome,
                    idempotencyKey: `return_inspect:rr:${id}:item:${item.id}`,
                    referenceType: "return_request",
                    referenceId: String(id),
                    createdById: adminId,
                  });
                }
              }
            }

            const patch: Record<string, unknown> = { status: nextStatus };
            if (typeof req.data?.adminNotes === "string") {
              patch.adminNotes = req.data.adminNotes;
            }

            const doc = await req.payload.update({
              collection: "return-requests",
              id: String(id),
              data: patch as any,
              overrideAccess: true,
              req: txReq,
            });

            await logAudit(txReq, {
              action: "return_request.status_changed",
              entity: "return-requests",
              entityId: String(id),
              before: { status: locked.status },
              after: patch,
            });

            return doc;
          });

          return Response.json({ doc: updated });
        } catch (err: any) {
          return Response.json(
            { message: err?.message ?? "Return status update failed" },
            { status: err?.statusCode ?? 400 },
          );
        }
      },
    },
  ],
  fields: [
    { name: "customer", type: "relationship", relationTo: "users", required: true, index: true, admin: { readOnly: true, position: "sidebar" } },
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "status", type: "select", required: true, defaultValue: "requested", options: ["requested", "approved", "rejected", "item_received", "inspected", "closed"], admin: { position: "sidebar", readOnly: true } },
    { name: "reason", type: "textarea", required: true },
    {
      name: "items",
      type: "array",
      required: true,
      minRows: 1,
      fields: [
        { name: "orderItemId", type: "text", required: true },
        { name: "product", type: "relationship", relationTo: "products", required: true },
        { name: "variant", type: "relationship", relationTo: "variants", required: false },
        { name: "quantity", type: "number", required: true, min: 1 },
        { name: "inspectionOutcome", type: "select", options: ["restockable", "damaged", "regrade"] },
        { name: "inspectionNotes", type: "textarea" },
      ],
    },
    { name: "adminNotes", type: "textarea", admin: { position: "sidebar" } },
    { name: "refunds", type: "join", collection: "refunds", on: "returnRequest" },
  ],
};
