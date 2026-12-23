import type { CollectionConfig } from "payload";

import { DESCRIPTION_FIELD, FAQS_FIELD, SEO_FIELDS, adminOnlyAccess, asciiSlugField, makeAdminPreview } from "@/cms/collections/base-fields";
import { makeRevalidateHooks, normalizeFaqs, reorderCategoryPositions } from "@/cms/collections/hooks";

export const Category: CollectionConfig = {
  slug: "categories",
  versions: { drafts: true },
  access: { ...adminOnlyAccess, read: () => true },
  admin: { useAsTitle: "title", group: "الكتالوج", defaultColumns: ["title", "parent", "position", "slug", "updatedAt"], ...makeAdminPreview("category") },
  hooks: {
    beforeValidate: [({ data }) => normalizeFaqs(data as { faqs?: unknown })],
    afterChange: [reorderCategoryPositions, ...makeRevalidateHooks("categories", ["bootstrap"]).afterChange],
    afterDelete: makeRevalidateHooks("categories", ["bootstrap"]).afterDelete,
  },
  fields: [
    { name: "title", type: "text", required: true, localized: true },
    { name: "parent", type: "relationship", relationTo: "categories", admin: { position: "sidebar" }, filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true) },
    { name: "position", type: "number", required: true, defaultValue: 0, min: 0, admin: { position: "sidebar" } },
    { name: "coverImage", type: "upload", relationTo: "media-assets", required: true },
    asciiSlugField("title"),
    DESCRIPTION_FIELD,
    FAQS_FIELD,
    ...SEO_FIELDS,
  ],
};
