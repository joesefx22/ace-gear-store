import type { CollectionOverride } from "@payloadcms/plugin-ecommerce/types";
import type { CollectionBeforeValidateHook, Field } from "payload";

import { INVENTORY_QUAD_FIELDS, adminOnlyAccess, isAdmin, stripPluginFields } from "@/cms/collections/base-fields";
import { makeRevalidateHooks } from "@/cms/collections/hooks";

export const Variants: CollectionOverride = ({ defaultCollection }) => {
  const pluginHooks = defaultCollection.hooks ?? {};
  const revalidateHooks = makeRevalidateHooks("variants", ["products-list"]);
  const hasDrafts = Boolean(typeof defaultCollection.versions === "object" && defaultCollection.versions?.drafts);

  const enforceParentAllowsVariants: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
    if (!data) return data;
    const productRef = data.product ?? originalDoc?.product;
    const productId = typeof productRef === "object" && productRef !== null ? productRef.id : productRef;
    if (!productId) throw new Error("Variant must belong to a valid product.");

    const parent = (await req.payload.findByID({ collection: "products", id: String(productId), depth: 0, overrideAccess: true, req })) as any;
    if (!parent?.enableVariants) throw new Error(`Cannot attach Variant to product #${productId} because enableVariants is false.`);

    const price = data.priceMinor ?? originalDoc?.priceMinor;
    const origPrice = data.originalPriceMinor;
    if (origPrice !== undefined && origPrice !== null && price !== undefined && Number(origPrice) <= Number(price)) {
      throw new Error("originalPriceMinor must be strictly greater than priceMinor.");
    }
    return data;
  };

  return {
    ...defaultCollection,
    access: {
      ...adminOnlyAccess,
      read: ({ req }) => (isAdmin({ req }) ? true : hasDrafts ? { _status: { equals: "published" } } : true),
    },
    admin: { ...defaultCollection.admin, group: "الكتالوج", defaultColumns: ["title", "sku", "priceMinor", "onHand", "reserved"] },
    hooks: {
      ...pluginHooks,
      beforeValidate: [...((pluginHooks.beforeValidate ?? []) as CollectionBeforeValidateHook[]), enforceParentAllowsVariants],
      afterChange: [...((pluginHooks.afterChange ?? []) as any[]), ...revalidateHooks.afterChange],
      afterDelete: [...((pluginHooks.afterDelete ?? []) as any[]), ...revalidateHooks.afterDelete],
    },
    fields: [
      ...stripPluginFields((defaultCollection.fields ?? []) as Field[]),
      { name: "sku", type: "text", required: true, unique: true, index: true },
      { name: "priceMinor", type: "number", required: true, min: 0 },
      { name: "originalPriceMinor", type: "number", min: 0 },
      { name: "costPriceMinor", type: "number", min: 0, access: { read: ({ req }) => isAdmin({ req }) } },
      ...INVENTORY_QUAD_FIELDS,
    ],
  };
};
