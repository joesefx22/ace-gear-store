import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const Refunds: CollectionConfig = {
  slug: "refunds",
  admin: { hidden: true, useAsTitle: "id", group: "الطلبات", defaultColumns: ["id", "order", "amountMinor", "reason", "status", "createdAt"] },
  access: {
    read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
    create: () => false, update: () => false, delete: () => false, admin: isAdmin,
  },
  fields: [
    { name: "payment", type: "relationship", relationTo: "payments", required: true, index: true },
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "customer", type: "relationship", relationTo: "users", required: false, index: true, admin: { readOnly: true, position: "sidebar" } },
    { name: "returnRequest", type: "relationship", relationTo: "return-requests", required: false, index: true },
    { name: "amountMinor", type: "number", required: true, min: 1 },
    { name: "reason", type: "select", required: true, options: ["return", "late_payment_oversold", "duplicate_payment", "cancelled_order", "admin"] },
    { name: "status", type: "select", required: true, defaultValue: "requested", options: ["requested", "processing", "succeeded", "failed", "cancelled"] },
    { name: "createdBy", type: "relationship", relationTo: "users", admin: { readOnly: true, position: "sidebar" } },
    { name: "notes", type: "textarea" },
  ],
};
