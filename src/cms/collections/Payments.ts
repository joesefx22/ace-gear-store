import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const Payments: CollectionConfig = {
  slug: "payments",
  admin: { useAsTitle: "id", group: "مخفي", hidden: true, defaultColumns: ["order", "method", "status", "expectedAmountMinor", "capturedAmountMinor", "refundedAmountMinor", "updatedAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "order", type: "relationship", relationTo: "orders", required: true, unique: true, index: true },
    { name: "method", type: "select", required: true, options: ["cod", "instapay", "paymob"] },
    { name: "status", type: "select", required: true, defaultValue: "unpaid", options: ["unpaid", "pending", "paid", "partially_refunded", "refunded", "failed"] },
    { name: "expectedAmountMinor", type: "number", required: true, min: 0 },
    { name: "capturedAmountMinor", type: "number", required: true, defaultValue: 0, min: 0 },
    { name: "refundedAmountMinor", type: "number", required: true, defaultValue: 0, min: 0 },
    { name: "currency", type: "select", required: true, defaultValue: "EGP", options: ["EGP"] },
  ],
};
