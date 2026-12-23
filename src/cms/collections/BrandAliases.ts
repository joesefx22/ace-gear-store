import type { CollectionConfig } from "payload";

import { adminOnlyAccess } from "@/cms/collections/base-fields";
import { normalizeSearchText } from "@/lib/core/search-normalize";

export const BrandAliases: CollectionConfig = {
  slug: "brand-aliases",
  admin: { useAsTitle: "alias", group: "الكتالوج", defaultColumns: ["alias", "normalizedAlias", "brand", "language"] },
  access: { ...adminOnlyAccess, read: () => true },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && typeof data.alias === "string" && data.alias.trim()) {
          data.normalizedAlias = normalizeSearchText(data.alias);
        }
        return data;
      },
    ],
  },
  fields: [
    { name: "brand", type: "relationship", relationTo: "brands", required: true, index: true },
    { name: "alias", type: "text", required: true },
    { name: "normalizedAlias", type: "text", required: true, index: true, admin: { readOnly: true } },
    { name: "language", type: "select", required: true, options: [{ label: "Arabic", value: "ar" }, { label: "English", value: "en" }] },
  ],
};
