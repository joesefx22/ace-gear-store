import { randomUUID } from "node:crypto";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const PaymentAttempts: CollectionConfig = {
  slug: "payment-attempts",
  admin: { useAsTitle: "internalReference", group: "مخفي", hidden: true, defaultColumns: ["internalReference", "order", "attemptNumber", "amountMinor", "status", "expiresAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "uid", type: "text", required: true, unique: true, defaultValue: () => randomUUID(), admin: { readOnly: true } },
    { name: "payment", type: "relationship", relationTo: "payments", required: true, index: true },
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "attemptNumber", type: "number", required: true, min: 1 },
    { name: "internalReference", type: "text", required: true, unique: true, index: true },
    { name: "paymobIntentionId", type: "text", index: true },
    { name: "paymobOrderId", type: "text", index: true },
    { name: "amountMinor", type: "number", required: true, min: 1 },
    { name: "currency", type: "select", required: true, defaultValue: "EGP", options: ["EGP"] },
    { name: "status", type: "select", required: true, defaultValue: "initiating", options: ["initiating", "awaiting_gateway", "ambiguous_timeout", "paid", "failed", "expired"] },
    { name: "expiresAt", type: "date", required: true },
  ],
};
