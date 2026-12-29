import type { CollectionConfig } from "payload";

import { adminOnlyAccess, isAdmin } from "@/cms/collections/base-fields";

export const Shipments: CollectionConfig = {
  slug: "shipments",
  admin: { hidden: true, useAsTitle: "trackingNumber", group: "الطلبات", defaultColumns: ["order", "provider", "trackingNumber", "status", "codExpectedMinor", "codCollectedMinor", "codSettledMinor"] },
  access: { ...adminOnlyAccess, delete: () => false },
  fields: [
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "provider", type: "select", required: true, defaultValue: "manual", options: ["manual", "jt", "bosta"] },
    { name: "trackingNumber", type: "text", index: true },
    { name: "providerReference", type: "text" },
    { name: "labelUrl", type: "text" },
    { name: "status", type: "select", required: true, defaultValue: "pending", options: ["pending", "picked_up", "in_transit", "out_for_delivery", "delivered", "returned", "cancelled"] },
    { name: "codExpectedMinor", type: "number", min: 0 },
    { name: "codCollectedMinor", type: "number", min: 0 },
    { name: "codSettledMinor", type: "number", required: true, defaultValue: 0, min: 0, admin: { readOnly: true }, access: { update: ({ req }) => isAdmin({ req }) } },
    { name: "codCollectedAt", type: "date" },
  ],
};
