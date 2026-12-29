import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const SettlementBatches: CollectionConfig = {
  slug: "settlement-batches",
  admin: { hidden: true, useAsTitle: "batchReference", group: "الطلبات", defaultColumns: ["batchReference", "provider", "expectedTotalMinor", "receivedTotalMinor", "settledAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "provider", type: "select", required: true, options: ["manual", "jt", "bosta"] },
    { name: "batchReference", type: "text", required: true, unique: true },
    { name: "expectedTotalMinor", type: "number", required: true, min: 0 },
    { name: "receivedTotalMinor", type: "number", required: true, min: 0 },
    { name: "bankStatementRef", type: "text", required: true },
    { name: "settledAt", type: "date", required: true },
    { name: "shipments", type: "array", required: true, minRows: 1, fields: [{ name: "shipment", type: "relationship", relationTo: "shipments", required: true }, { name: "settledAmountMinor", type: "number", required: true, min: 1 }] },
  ],
};
