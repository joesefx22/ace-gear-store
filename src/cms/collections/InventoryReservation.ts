import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const InventoryReservation: CollectionConfig = {
  slug: "inventory-reservations",
  admin: { useAsTitle: "id", group: "مخفي", hidden: true, defaultColumns: ["order", "product", "variant", "quantity", "status", "expiresAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "product", type: "relationship", relationTo: "products", required: true, index: true },
    { name: "variant", type: "relationship", relationTo: "variants", required: false },
    { name: "quantity", type: "number", required: true, min: 1 },
    { name: "status", type: "select", required: true, defaultValue: "active", options: ["active", "released", "expired", "converted"] },
    { name: "expiresAt", type: "date", required: true },
    { name: "releasedAt", type: "date" },
    { name: "expiredAt", type: "date" },
    { name: "convertedAt", type: "date" },
  ],
};
