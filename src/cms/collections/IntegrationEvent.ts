import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const IntegrationEvent: CollectionConfig = {
  slug: "integration-events",
  admin: { useAsTitle: "dedupKey", group: "مخفي", hidden: true, defaultColumns: ["provider", "eventType", "status", "attemptCount", "processedAt", "createdAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "provider", type: "text", required: true, index: true },
    { name: "dedupKey", type: "text", required: true, index: true },
    { name: "eventType", type: "text", required: true },
    { name: "status", type: "select", required: true, defaultValue: "received", options: ["received", "processing", "processed", "failed"] },
    { name: "payloadSha256", type: "text", required: true },
    { name: "redactedPayload", type: "json", required: true },
    { name: "attemptCount", type: "number", required: true, defaultValue: 0, min: 0 },
    { name: "lockedUntil", type: "date" },
    { name: "lastError", type: "textarea" },
    { name: "processedAt", type: "date" },
    { name: "retentionExpiresAt", type: "date", required: true },
  ],
};
