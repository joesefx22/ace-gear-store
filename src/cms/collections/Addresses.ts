import type { CollectionOverride } from "@payloadcms/plugin-ecommerce/types";
import type { Field } from "payload";

import { isAdmin } from "@/cms/collections/base-fields";

export const Addresses: CollectionOverride = ({ defaultCollection }) => {
  const fields = ((defaultCollection.fields ?? []) as Field[]).map((fld) => {
    if ((fld as { name?: string }).name === "country" && fld.type === "select") {
      const sel = fld as Field & { options?: Array<{ label: string; value: string }> };
      return { ...sel, options: [{ label: "Egypt", value: "EG" }, ...(sel.options ?? [])], defaultValue: "EG" };
    }
    return fld;
  });
  fields.push({ name: "governorate", type: "text", required: true });

  return {
    ...defaultCollection,
    fields,
    access: {
      read: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
      create: ({ req }) => Boolean(req.user),
      update: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
      delete: ({ req }) => (!req.user ? false : isAdmin({ req }) ? true : { customer: { equals: req.user.id } }),
      admin: isAdmin,
    },
    admin: { ...(defaultCollection.admin ?? {}), group: "مخفي", hidden: true },
  };
};
