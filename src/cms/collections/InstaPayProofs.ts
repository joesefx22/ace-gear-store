import type { CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const InstaPayProofs: CollectionConfig = {
  slug: "instapay-proofs",
  admin: { hidden: true, useAsTitle: "transferReference", group: "الطلبات", defaultColumns: ["order", "transferReference", "claimedAmountMinor", "status", "bankStatementRef", "createdAt"] },
  access: {
    read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
    create: () => false, update: () => false, delete: () => false, admin: isAdmin,
  },
  fields: [
    { name: "payment", type: "relationship", relationTo: "payments", required: true, index: true },
    { name: "order", type: "relationship", relationTo: "orders", required: true, index: true },
    { name: "customer", type: "relationship", relationTo: "users", required: false, index: true, admin: { readOnly: true, position: "sidebar" } },
    { name: "privateStorageKey", type: "text", required: true, unique: true, admin: { readOnly: true } },
    { name: "transferReference", type: "text", required: true },
    { name: "senderHandle", type: "text" },
    { name: "claimedAmountMinor", type: "number", required: true, min: 1 },
    { name: "status", type: "select", required: true, defaultValue: "awaiting_verification", options: ["awaiting_proof", "awaiting_verification", "verified", "rejected"] },
    { name: "bankStatementRef", type: "text" },
    { name: "rejectionReason", type: "textarea" },
    { name: "verifiedBy", type: "relationship", relationTo: "users", admin: { readOnly: true, position: "sidebar" } },
    { name: "verifiedAt", type: "date", admin: { readOnly: true, position: "sidebar" } },
  ],
};
