import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const AuditLog: CollectionConfig = {
  slug: "audit-logs",
  admin: { useAsTitle: "action", group: "مخفي", hidden: true, defaultColumns: ["action", "entity", "entityId", "actorEmail", "createdAt"] },
  access: { read: isAdmin, create: () => false, update: () => false, delete: () => false, admin: isAdmin },
  fields: [
    { name: "actor", type: "relationship", relationTo: "users" },
    { name: "actorEmail", type: "text" },
    { name: "action", type: "text", required: true },
    { name: "entity", type: "text", required: true, index: true },
    { name: "entityId", type: "text", required: true, index: true },
    { name: "beforeRedacted", type: "json" },
    { name: "afterRedacted", type: "json" },
    { name: "requestId", type: "text" },
    { name: "ip", type: "text" },
  ],
};
