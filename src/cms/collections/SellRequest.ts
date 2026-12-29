import { addDataAndFileToRequest } from "payload";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";
import { logAudit } from "@/lib/core/audit";

const SELL_STATUS_FLOW: Record<string, readonly string[]> = {
  submitted: ["under_review", "rejected", "cancelled"],
  under_review: ["offer_sent", "rejected", "cancelled"],
  offer_sent: ["accepted", "rejected", "cancelled"],
  accepted: ["item_received", "cancelled"],
  item_received: ["inspected", "rejected"],
  inspected: ["ownership_transferred", "rejected"],
  ownership_transferred: ["payout_pending"],
  payout_pending: ["completed"],
  completed: [],
  rejected: [],
  cancelled: [],
};

export const SellRequest: CollectionConfig = {
  slug: "sell-requests",
  admin: { hidden: true, useAsTitle: "title", group: "الطلبات", defaultColumns: ["title", "customer", "askingPriceMinor", "offeredPriceMinor", "status", "createdAt"] },
  access: {
    read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
    create: () => false, update: isAdmin, delete: () => false, admin: isAdmin,
  },
  endpoints: [
    {
      path: "/:id/status",
      method: "post",
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: "Forbidden" }, { status: 403 });
        await addDataAndFileToRequest(req);
        const id = Number(req.routeParams?.id);
        const nextStatus = req.data?.status;
        if (!Number.isSafeInteger(id) || id <= 0 || typeof nextStatus !== "string") return Response.json({ message: "Invalid input" }, { status: 400 });

        const existing = (await req.payload.findByID({ collection: "sell-requests", id: String(id), depth: 0, overrideAccess: true, req })) as any;
        if (!(SELL_STATUS_FLOW[existing.status] ?? []).includes(nextStatus)) {
          return Response.json({ message: `Invalid transition: ${existing.status} -> ${nextStatus}` }, { status: 409 });
        }
        if (nextStatus === "ownership_transferred" && !existing.ownershipAccepted && !req.data?.ownershipAccepted) {
          return Response.json({ message: "Seller ownership transfer terms must be accepted first." }, { status: 400 });
        }

        const patch: Record<string, unknown> = { status: nextStatus };
        if (typeof req.data?.offeredPriceMinor === "number") patch.offeredPriceMinor = req.data.offeredPriceMinor;
        if (typeof req.data?.acceptedPriceMinor === "number") patch.acceptedPriceMinor = req.data.acceptedPriceMinor;
        if (typeof req.data?.inspectionNotes === "string") patch.inspectionNotes = req.data.inspectionNotes;
        if (typeof req.data?.adminNotes === "string") patch.adminNotes = req.data.adminNotes;
        if (nextStatus === "ownership_transferred") { patch.ownershipAccepted = true; patch.ownershipAcceptedAt = new Date().toISOString(); }
        if (nextStatus === "completed") {
          if (!req.data?.payoutReference || !req.data?.payoutIdempotencyKey) {
            return Response.json({ message: "payoutReference and payoutIdempotencyKey are required." }, { status: 400 });
          }
          patch.payoutReference = String(req.data.payoutReference);
          patch.payoutIdempotencyKey = String(req.data.payoutIdempotencyKey);
          patch.paidOutAt = new Date().toISOString();
        }

        const updated = await req.payload.update({ collection: "sell-requests", id: String(id), data: patch as any, overrideAccess: true, req });
        await logAudit(req, { action: "sell_request.status_changed", entity: "sell-requests", entityId: String(id), before: { status: existing.status }, after: patch });
        return Response.json({ doc: updated });
      },
    },
  ],
  fields: [
    { name: "customer", type: "relationship", relationTo: "users", required: true, index: true, admin: { readOnly: true, position: "sidebar" } },
    { name: "title", type: "text", required: true },
    { name: "brand", type: "relationship", relationTo: "brands", required: false, admin: { position: "sidebar" } },
    { name: "customBrandText", type: "text" },
    { name: "sportType", type: "select", required: true, options: ["padel", "tennis", "shoes", "general"] },
    { name: "productType", type: "select", required: true, options: ["racket", "shoes", "bag", "balls", "grip", "accessory"] },
    { name: "condition", type: "select", required: true, options: ["new", "used"] },
    { name: "conditionGrade", type: "select", options: ["like_new", "excellent", "good", "fair"], admin: { condition: (data) => data?.condition === "used" } },
    { name: "phone", type: "text", required: true },
    { name: "description", type: "textarea", required: true },
    { name: "askingPriceMinor", type: "number", required: true, min: 0 },
    { name: "offeredPriceMinor", type: "number", min: 0, admin: { position: "sidebar" } },
    { name: "acceptedPriceMinor", type: "number", min: 0, admin: { position: "sidebar" } },
    { name: "currency", type: "select", required: true, defaultValue: "EGP", options: ["EGP"] },
    { name: "status", type: "select", required: true, defaultValue: "submitted", options: Object.keys(SELL_STATUS_FLOW), admin: { position: "sidebar", readOnly: true } },
    { name: "ownershipAccepted", type: "checkbox", required: true, defaultValue: false, admin: { position: "sidebar" } },
    { name: "ownershipAcceptedAt", type: "date", admin: { position: "sidebar", readOnly: true } },
    { name: "inspectionNotes", type: "textarea" },
    { name: "payoutReference", type: "text", admin: { position: "sidebar" } },
    { name: "payoutIdempotencyKey", type: "text", unique: true, admin: { position: "sidebar", readOnly: true } },
    { name: "paidOutAt", type: "date", admin: { position: "sidebar", readOnly: true } },
    { name: "adminNotes", type: "textarea", admin: { position: "sidebar" } },
    { name: "privatePhotos", type: "join", collection: "private-sell-request-media", on: "sellRequest" },
  ],
};
