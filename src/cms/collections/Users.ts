import { sql } from "@payloadcms/db-postgres/drizzle";

import type { CollectionBeforeChangeHook, CollectionConfig } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

const ensureFirstUserIsAdmin: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create" || !data) return data;
  await req.payload.db.drizzle.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(918273645)`);
    const result = await tx.execute(sql`SELECT COUNT(*)::int AS c FROM users`);
    if (Number((result.rows?.[0] as { c: number })?.c ?? 0) === 0) data.roles = ["admin"];
  });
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
