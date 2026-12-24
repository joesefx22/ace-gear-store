import { sql } from "@payloadcms/db-postgres/drizzle";

import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

/**
 * Acquires pg_advisory_xact_lock on the ACTIVE Payload transaction handle so the lock
 * stays held until Payload's INSERT INTO users commits (eliminates first-admin race).
 */
const ensureFirstUserIsAdmin: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create" || !data) return data;

  const dbAny = req.payload.db as any;
  const resolvedTxId =
    req.transactionID !== undefined && req.transactionID !== null
      ? await req.transactionID
      : undefined;
  const txHandle =
    resolvedTxId !== undefined && resolvedTxId !== null
      ? (dbAny.sessions?.[resolvedTxId]?.db ?? dbAny.drizzle)
      : dbAny.drizzle;

  await txHandle.execute(sql`SELECT pg_advisory_xact_lock(918273645)`);
  const result = await txHandle.execute(sql`SELECT COUNT(*)::int AS c FROM users`);
  if (Number((result.rows?.[0] as { c: number })?.c ?? 0) === 0) {
    data.roles = ["admin"];
  }

  return data;
};

export const Users: CollectionConfig = {
  slug: "users",
  auth: true,
  admin: { useAsTitle: "email", group: "المستخدمين", defaultColumns: ["email", "name", "roles", "createdAt"] },
  access: {
    read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { id: { equals: req.user.id } }),
    create: () => false,
    update: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { id: { equals: req.user.id } }),
    delete: isAdmin,
    admin: isAdmin,
  },
  hooks: { beforeChange: [ensureFirstUserIsAdmin] },
  fields: [
    { name: "name", type: "text" },
    {
      name: "roles",
      type: "select",
      hasMany: true,
      required: true,
      defaultValue: ["customer"],
      options: [{ label: "Admin", value: "admin" }, { label: "Customer", value: "customer" }],
      access: { create: ({ req }) => isAdmin({ req }), update: ({ req }) => isAdmin({ req }) },
    },
  ],
};
