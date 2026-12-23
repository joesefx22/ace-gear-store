import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const ReturnRequest: CollectionConfig = {
  slug: "return-requests",
  admin: { useAsTitle: "id", group: "الطلبات", defaultColumns: ["id", "order", "customer", "status", "createdAt"] },
  access: {
    read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
    create: () => false, update: isAdmin, delete: () => false, admin: isAdmin,
  },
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
