import { sql } from "@payloadcms/db-postgres/drizzle";

import type { CollectionOverride } from "@payloadcms/plugin-ecommerce/types";
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionBeforeChangeHook, CollectionBeforeValidateHook, Field } from "payload";

import { DESCRIPTION_FIELD, FAQS_FIELD, INVENTORY_QUAD_FIELDS, SEO_FIELDS, adminOnlyAccess, asciiSlugField, isAdmin, makeAdminPreview, stripPluginFields } from "@/cms/collections/base-fields";
import { makeRevalidateHooks, normalizeFaqs } from "@/cms/collections/hooks";
import { syncProductSearchDocuments } from "@/lib/core/search-sync";

export const Products: CollectionOverride = ({ defaultCollection }) => {
  const pluginHooks = defaultCollection.hooks ?? {};
  const revalidateHooks = makeRevalidateHooks("products", ["products-list", "bootstrap"]);

  const validateProductInvariants: CollectionBeforeValidateHook = async ({ data, originalDoc }) => {
    if (!data) return data;

    const gallery = Array.isArray(data.gallery) ? data.gallery : [];
    const validGallery = gallery.filter((row: any) => row && row.media);
    if (validGallery.length > 0) {
      if (!validGallery.some((row: any) => row.isPrimary)) validGallery[0].isPrimary = true;
      data.gallery = validGallery;
      data.primaryImage = validGallery.find((r: any) => r.isPrimary)?.media;
    } else if (!data.primaryImage && data._status === "published") {
      throw new Error("Published products require at least one gallery image.");
    }

    const condition = data.condition ?? originalDoc?.condition ?? "new";
    if (condition === "used") {
      if (!data.conditionGrade && !originalDoc?.conditionGrade) throw new Error("conditionGrade is required for used products.");
      const notes = data.conditionNotes ?? originalDoc?.conditionNotes;
      const notesStr = typeof notes === "string" ? notes : notes && typeof notes === "object" ? String((notes as Record<string, unknown>).ar ?? (notes as Record<string, unknown>).en ?? "") : "";
      if (notesStr.trim().length > 0 && notesStr.trim().length < 5) throw new Error("conditionNotes must be at least 5 characters for used products.");
    } else {
      data.conditionGrade = null;
    }

    const price = data.priceMinor ?? originalDoc?.priceMinor;
    const origPrice = data.originalPriceMinor;
    if (origPrice !== undefined && origPrice !== null && price !== undefined && Number(origPrice) <= Number(price)) {
      throw new Error("originalPriceMinor must be strictly greater than priceMinor.");
    }

    if (Boolean(data.enableVariants ?? originalDoc?.enableVariants ?? false)) {
      data.onHand = 0; data.reserved = 0; data.quarantined = 0;
    }
    return normalizeFaqs(data);
  };

  const guardVariantsAndPublish: CollectionBeforeChangeHook = async ({ data, originalDoc, operation, req }) => {
    if (!data) return data;
    if (operation === "update" && originalDoc && data.enableVariants !== undefined && Boolean(data.enableVariants) !== Boolean(originalDoc.enableVariants)) {
      const productId = Number(originalDoc.id);
      const refsRes = await req.payload.db.drizzle.execute(sql`
        SELECT (
          EXISTS (SELECT 1 FROM orders_items WHERE product_id = ${productId})
          OR EXISTS (SELECT 1 FROM inventory_reservations WHERE product_id = ${productId})
          OR EXISTS (SELECT 1 FROM inventory_movements WHERE product_id = ${productId})
          OR EXISTS (SELECT 1 FROM variants WHERE product_id = ${productId})
        ) AS has_refs
      `);
      if (originalDoc._status === "published" || Boolean((refsRes.rows?.[0] as any)?.has_refs)) {
        throw new Error("Cannot toggle enableVariants after publication or once variants/orders/inventory history exist.");
      }
    }

    const nextStatus = data._status ?? originalDoc?._status;
    if (nextStatus === "published" && Boolean(data.enableVariants ?? originalDoc?.enableVariants ?? false)) {
      if (!originalDoc?.id) throw new Error("Save product as draft and create at least one Variant before publishing.");
      const variantsCountRes = await req.payload.find({ collection: "variants", where: { product: { equals: originalDoc.id } }, limit: 1, depth: 0, overrideAccess: true, req });
      if (variantsCountRes.totalDocs < 1) throw new Error("Cannot publish a product with enableVariants=true without at least one Variant.");
    }
    return data;
  };

  const syncSearchAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
    if (doc?.id && process.env.SKIP_SEARCH_SYNC !== "1") {
      await syncProductSearchDocuments(req.payload, Number(doc.id), req).catch(() => null);
    }
    return doc;
  };

  return {
    ...defaultCollection,
    access: {
      ...adminOnlyAccess,
      read: ({ req }) => (isAdmin({ req }) ? true : { _status: { equals: "published" } }),
    },
    admin: {
      ...defaultCollection.admin,
      group: "الكتالوج",
      useAsTitle: "title",
      defaultColumns: ["title", "brand", "sportType", "productType", "condition", "priceMinor", "onHand", "_status"],
      ...makeAdminPreview("product"),
    },
    hooks: {
      ...pluginHooks,
      beforeValidate: [...((pluginHooks.beforeValidate ?? []) as CollectionBeforeValidateHook[]), validateProductInvariants],
      beforeChange: [...((pluginHooks.beforeChange ?? []) as CollectionBeforeChangeHook[]), guardVariantsAndPublish],
      afterChange: [...((pluginHooks.afterChange ?? []) as CollectionAfterChangeHook[]), syncSearchAfterChange, ...revalidateHooks.afterChange],
      afterDelete: [...((pluginHooks.afterDelete ?? []) as CollectionAfterDeleteHook[]), ...revalidateHooks.afterDelete],
    },
    fields: [
      { name: "duplicateButton", type: "ui", admin: { position: "sidebar", components: { Field: "@/features/admin/duplicate-product-button" } } },
      { name: "title", type: "text", required: true, localized: true },
      asciiSlugField("title"),
      { name: "brand", type: "relationship", relationTo: "brands", required: true, index: true, admin: { position: "sidebar" } },
      { name: "sportType", type: "select", required: true, index: true, options: [{ label: "Padel / بادل", value: "padel" }, { label: "Tennis / تنس", value: "tennis" }, { label: "Shoes / أحذية", value: "shoes" }, { label: "General / عام", value: "general" }], admin: { position: "sidebar" } },
      { name: "productType", type: "select", required: true, index: true, options: [{ label: "Racket / مضرب", value: "racket" }, { label: "Shoes / حذاء", value: "shoes" }, { label: "Bag / شنطة", value: "bag" }, { label: "Balls / كرات", value: "balls" }, { label: "Grip / جريب", value: "grip" }, { label: "Accessory / إكسسوار", value: "accessory" }], admin: { position: "sidebar" } },
      { name: "categories", type: "relationship", relationTo: "categories", hasMany: true, admin: { position: "sidebar", sortOptions: "title" } },
      { name: "condition", type: "select", required: true, defaultValue: "new", options: [{ label: "New / جديد", value: "new" }, { label: "Used / مستعمل", value: "used" }], admin: { position: "sidebar" } },
      { name: "conditionGrade", type: "select", options: [{ label: "Like New / كالجديد", value: "like_new" }, { label: "Excellent / ممتاز", value: "excellent" }, { label: "Good / جيد", value: "good" }, { label: "Fair / مقبول", value: "fair" }], admin: { position: "sidebar", condition: (data) => data?.condition === "used" } },
      { name: "conditionNotes", type: "textarea", localized: true, admin: { position: "sidebar", condition: (data) => data?.condition === "used" } },
      ...stripPluginFields((defaultCollection.fields ?? []) as Field[]),
      { name: "priceMinor", type: "number", required: true, min: 0 },
      { name: "originalPriceMinor", type: "number", min: 0 },
      { name: "costPriceMinor", type: "number", min: 0, admin: { position: "sidebar" }, access: { read: ({ req }) => isAdmin({ req }) } },
      ...INVENTORY_QUAD_FIELDS,
      { name: "primaryImage", type: "upload", relationTo: "media-assets", admin: { hidden: true } },
      { name: "gallery", type: "array", minRows: 1, fields: [{ name: "media", type: "upload", relationTo: "media-assets", required: true }, { name: "isPrimary", type: "checkbox", defaultValue: false }] },
      DESCRIPTION_FIELD,
      {
        name: "specs",
        type: "group",
        label: "Technical Specifications",
        fields: [
          { name: "weightGrams", type: "number", min: 0 },
          { name: "balance", type: "select", options: ["head_light", "balanced", "head_heavy"] },
          { name: "shape", type: "select", options: ["round", "teardrop", "diamond"] },
          { name: "surface", type: "select", options: ["carbon_18k", "carbon_12k", "carbon_3k", "fiberglass", "hybrid"] },
          { name: "core", type: "select", options: ["soft", "medium", "hard"] },
          { name: "thicknessMm", type: "number", min: 0 },
          { name: "headSizeCm2", type: "number", min: 0 },
          { name: "lengthCm", type: "number", min: 0 },
          { name: "stringPattern", type: "text" },
          { name: "courtType", type: "select", options: ["padel_turf", "clay", "hard", "all_court"] },
          { name: "notes", type: "textarea", localized: true },
        ],
      },
      { name: "glbModel", label: "3D Model (.glb)", type: "upload", relationTo: "media3d", admin: { position: "sidebar" } },
      { name: "sourceSellRequest", type: "relationship", relationTo: "sell-requests", unique: true, admin: { position: "sidebar", readOnly: true } },
      { name: "relatedProducts", type: "relationship", relationTo: "products", hasMany: true, filterOptions: ({ id }) => (id ? { id: { not_in: [id] } } : true) },
      FAQS_FIELD,
      { name: "reviews", type: "join", collection: "reviews", on: "product" },
      ...SEO_FIELDS,
    ],
  };
};
