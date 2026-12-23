import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const PrivateSellRequestMedia: CollectionConfig = {
  slug: "private-sell-request-media",
  admin: { useAsTitle: "privateStorageKey", group: "مخفي", hidden: true, defaultColumns: ["sellRequest", "ownerUser", "mimeType", "sizeBytes", "createdAt"] },
  access: {
    read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { ownerUser: { equals: req.user.id } }),
    create: () => false, update: () => false, delete: () => false, admin: isAdmin,
  },
  fields: [
    { name: "sellRequest", type: "relationship", relationTo: "sell-requests", required: false, index: true },
    { name: "ownerUser", type: "relationship", relationTo: "users", required: true, index: true },
    { name: "privateStorageKey", type: "text", required: true, unique: true },
    { name: "mimeType", type: "text", required: true },
    { name: "sizeBytes", type: "number", required: true, min: 1, max: 5 * 1024 * 1024 },
    { name: "sha256", type: "text", required: true },
  ],
};
