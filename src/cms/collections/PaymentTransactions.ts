import { randomUUID } from "node:crypto";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const PaymentTransactions: CollectionConfig = {
  slug: "payment-transactions",
  admin: { useAsTitle: "idempotencyKey", group: "مخفي", hidden: true, defaultColumns: ["order", "provider", "transactionType", "amountMinor", "isLateProviderEvent", "occurredAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "uid", type: "text", required: true, unique: true, defaultValue: () => randomUUID(), admin: { readOnly: true } },
    { name: "payment", type: "relationship", relationTo: "payments", required: true, index: true },
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "attempt", type: "relationship", relationTo: "payment-attempts", required: false },
    { name: "providerTransactionRecord", type: "relationship", relationTo: "provider-transactions", required: false },
    { name: "refund", type: "relationship", relationTo: "refunds", required: false },
    { name: "refundAttempt", type: "relationship", relationTo: "refund-attempts", required: false },
    { name: "shipment", type: "relationship", relationTo: "shipments", required: false },
    { name: "settlementBatch", type: "relationship", relationTo: "settlement-batches", required: false },
    { name: "reversalOf", type: "relationship", relationTo: "payment-transactions", required: false },
    { name: "provider", type: "select", required: true, options: ["paymob", "instapay", "cod_manual", "cod_courier"] },
    { name: "transactionType", type: "select", required: true, options: ["gateway_capture", "instapay_verified", "cod_collected", "cod_settled", "refund_settled", "reversal", "adjustment"] },
    { name: "isLateProviderEvent", type: "checkbox", required: true, defaultValue: false },
    { name: "amountMinor", type: "number", required: true, min: 1 },
    { name: "currency", type: "select", required: true, defaultValue: "EGP", options: ["EGP"] },
    { name: "providerReference", type: "text" },
    { name: "idempotencyKey", type: "text", required: true, unique: true, index: true },
    { name: "occurredAt", type: "date", required: true, defaultValue: () => new Date() },
  ],
};
