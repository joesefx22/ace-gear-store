import { randomUUID } from "node:crypto";

import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const OutboxEvent: CollectionConfig = {
  slug: "outbox-events",
  admin: {
    useAsTitle: "topic",
    group: "مخفي",
    hidden: true,
    defaultColumns: ["topic", "status", "retryCount", "nextAttemptAt", "lockedUntil", "dispatchedAt"],
  },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "uid", type: "text", required: true, unique: true, defaultValue: () => randomUUID(), admin: { readOnly: true } },
    { name: "topic", type: "text", required: true, index: true },
    { name: "payload", type: "json", required: true },
    { name: "status", type: "select", required: true, defaultValue: "pending", options: ["pending", "processing", "dispatched", "failed"] },
    { name: "retryCount", type: "number", required: true, defaultValue: 0, min: 0 },
    { name: "nextAttemptAt", type: "date", required: true, defaultValue: () => new Date() },
    { name: "lockedUntil", type: "date" },
    { name: "dispatchedAt", type: "date" },
    { name: "lastError", type: "textarea" },
  ],
};
