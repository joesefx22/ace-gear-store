import type { CollectionConfig } from "payload";

import { adminOnlyAccess, asciiSlugField } from "@/cms/collections/base-fields";
import { makeRevalidateHooks } from "@/cms/collections/hooks";

export const Brands: CollectionConfig = {
  slug: "brands",
  admin: { useAsTitle: "canonicalName", group: "الكتالوج", defaultColumns: ["canonicalName", "displayName", "slug", "updatedAt"] },
  access: { ...adminOnlyAccess, read: () => true },
  hooks: { ...makeRevalidateHooks("brands", ["bootstrap", "products-list"]) },
  fields: [
    { name: "canonicalName", type: "text", required: true, unique: true, index: true },
    { name: "displayName", type: "text", required: true, localized: true },
    asciiSlugField("canonicalName"),
    { name: "logo", type: "upload", relationTo: "media-assets" },
  ],
};
