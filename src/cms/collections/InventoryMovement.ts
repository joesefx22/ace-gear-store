import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const InventoryMovement: CollectionConfig = {
  slug: "inventory-movements",
  admin: { useAsTitle: "idempotencyKey", group: "مخفي", hidden: true, defaultColumns: ["product", "variant", "type", "deltaOnHand", "deltaReserved", "deltaQuarantined", "createdAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "product", type: "relationship", relationTo: "products", required: true, index: true },
    { name: "variant", type: "relationship", relationTo: "variants", required: false },
    { name: "type", type: "select", required: true, options: ["arrival", "c2b_intake", "quarantine_pass", "reserve", "release", "expire", "sale", "return_intake", "write_off", "adjustment"] },
    { name: "deltaOnHand", type: "number", required: true, defaultValue: 0 },
    { name: "deltaReserved", type: "number", required: true, defaultValue: 0 },
    { name: "deltaQuarantined", type: "number", required: true, defaultValue: 0 },
    { name: "idempotencyKey", type: "text", required: true, unique: true },
    { name: "referenceType", type: "text", required: true },
    { name: "referenceId", type: "text", required: true },
    { name: "reason", type: "text" },
    { name: "reversalOf", type: "relationship", relationTo: "inventory-movements" },
    { name: "createdBy", type: "relationship", relationTo: "users" },
  ],
};
