import { randomUUID } from "node:crypto";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const RefundAttempts: CollectionConfig = {
  slug: "refund-attempts",
  admin: { useAsTitle: "internalReference", group: "مخفي", hidden: true, defaultColumns: ["internalReference", "refund", "attemptNumber", "amountMinor", "status", "expiresAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "uid", type: "text", required: true, unique: true, defaultValue: () => randomUUID(), admin: { readOnly: true } },
    { name: "refund", type: "relationship", relationTo: "refunds", required: true, index: true },
    { name: "payment", type: "relationship", relationTo: "payments", required: true, index: true },
    { name: "providerTransactionRecord", type: "relationship", relationTo: "provider-transactions", required: false },
    { name: "attemptNumber", type: "number", required: true, min: 1 },
    { name: "internalReference", type: "text", required: true, unique: true, index: true },
    { name: "providerRefundId", type: "text", index: true },
    { name: "amountMinor", type: "number", required: true, min: 1 },
    { name: "status", type: "select", required: true, defaultValue: "initiating", options: ["initiating", "awaiting_gateway", "ambiguous_timeout", "succeeded", "failed"] },
    { name: "expiresAt", type: "date", required: true },
  ],
};
