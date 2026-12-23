import type { CollectionConfig } from "payload";

import { adminOnlyAccess } from "@/cms/collections/base-fields";
import { revalidate } from "@/cms/collections/hooks";

export const Reviews: CollectionConfig = {
  slug: "reviews",
  access: { ...adminOnlyAccess, read: () => true, create: () => false },
  hooks: {
    afterChange: [
      async ({ doc, req }) => {
        const productId = typeof doc.product === "object" ? doc.product?.id : doc.product;
        if (!productId) return;
        try {
          const product = await req.payload.findByID({ collection: "products", id: productId, depth: 0, select: { slug: true } as any });
          if (product?.slug) revalidate(`products-${product.slug}`);
        } catch {}
      },
    ],
  },
  admin: { useAsTitle: "title", group: "المحتوى", defaultColumns: ["title", "product", "rating", "authorName", "createdAt"] },
  fields: [
    { name: "product", type: "relationship", relationTo: "products", required: true, index: true },
    { name: "authorUser", type: "relationship", relationTo: "users", admin: { position: "sidebar", readOnly: true } },
    { name: "authorName", type: "text", required: true },
    { name: "authorEmail", type: "email", required: true },
    { name: "title", type: "text", required: true },
    { name: "body", type: "textarea", required: true },
    { name: "rating", type: "number", min: 1, max: 5, required: true },
  ],
};
