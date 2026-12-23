import { randomUUID } from "node:crypto";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const ProviderTransactions: CollectionConfig = {
  slug: "provider-transactions",
  admin: { useAsTitle: "providerTransactionId", group: "مخفي", hidden: true, defaultColumns: ["provider", "providerTransactionId", "order", "lastReportedCapturedMinor", "lastReportedRefundedMinor", "status"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "uid", type: "text", required: true, unique: true, defaultValue: () => randomUUID(), admin: { readOnly: true } },
    { name: "payment", type: "relationship", relationTo: "payments", required: true, index: true },
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "attempt", type: "relationship", relationTo: "payment-attempts", required: false },
    { name: "provider", type: "select", required: true, defaultValue: "paymob", options: ["paymob"] },
    { name: "providerTransactionId", type: "text", required: true, index: true },
    { name: "lastReportedCapturedMinor", type: "number", required: true, defaultValue: 0, min: 0 },
    { name: "lastReportedRefundedMinor", type: "number", required: true, defaultValue: 0, min: 0 },
    { name: "currency", type: "select", required: true, defaultValue: "EGP", options: ["EGP"] },
    { name: "status", type: "select", required: true, defaultValue: "authorized", options: ["authorized", "captured", "partially_refunded", "refunded", "voided", "failed"] },
  ],
};
