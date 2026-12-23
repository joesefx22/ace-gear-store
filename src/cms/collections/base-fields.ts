import {
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";
import { slugField } from "payload";

import type { CollectionAdminOptions, Field, PayloadRequest } from "payload";

import { getServerEnv } from "@/lib/env/server";

type RoleUser = { id?: number | string; roles?: string[] | null } | null | undefined;

export const checkRole = (allowedRoles: readonly string[], user?: RoleUser): boolean => {
  if (!user || !Array.isArray(user.roles)) return false;
  return allowedRoles.some((role) => user.roles!.includes(role));
};

export const isAdmin = ({ req }: { req: PayloadRequest }): boolean =>
  checkRole(["admin"], req.user as RoleUser);

export const adminOnlyAccess = { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin, admin: isAdmin };

const pickCanonicalString = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.en === "string" && obj.en.trim()) return obj.en;
    if (typeof obj.ar === "string" && obj.ar.trim()) return obj.ar;
    for (const v of Object.values(obj)) {
      if (typeof v === "string" && v.trim()) return v;
    }
  }
  return "";
};

export const slugifyAscii = (input: unknown): string => {
  const raw = pickCanonicalString(input).trim().toLowerCase();
  const ascii = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii || `item-${Date.now().toString(36)}`;
};

export const asciiSlugField = (useAsSlug = "title"): Field =>
  ({ ...(slugField({ useAsSlug, slugify: slugifyAscii }) as Field), unique: true, index: true }) as Field;

const STRIPPED_PLUGIN_FIELDS = new Set(["priceInUSDEnabled", "priceInUSD", "originalPriceInUSD", "inventory", "layout"]);

export const stripPluginFields = (fields: Field[]): Field[] => {
  const clean = (field: Field): Field | null => {
    const name = (field as { name?: string }).name;
    if (name && STRIPPED_PLUGIN_FIELDS.has(name)) return null;
    if (field.type === "row" || field.type === "group" || field.type === "collapsible" || field.type === "array") {
      const sub = ((field as { fields?: Field[] }).fields ?? []).map(clean).filter((x): x is Field => x !== null);
      if (field.type !== "array" && sub.length === 0) return null;
      return { ...field, fields: sub } as Field;
    }
    return field;
  };
  return fields.map(clean).filter((x): x is Field => x !== null);
};

export function makeAdminPreview(collection: "product" | "category"): Pick<NonNullable<CollectionAdminOptions>, "livePreview" | "preview"> {
  const buildUrl = (slug: string) => {
    if (!slug) return "";
    const params = new URLSearchParams({ slug, collection, path: `/ar/${collection}/${slug}`, previewSecret: getServerEnv().PREVIEW_SECRET });
    return `/preview?${params.toString()}`;
  };
  return {
    livePreview: { url: ({ data }) => buildUrl(typeof data?.slug === "string" ? data.slug : "") },
    preview: (data) => buildUrl(typeof data?.slug === "string" ? data.slug : ""),
  };
}

export const DESCRIPTION_FIELD: Field = {
  name: "description",
  type: "richText",
  localized: true,
  editor: lexicalEditor({
    features: ({ rootFeatures }) => [
      ...rootFeatures,
      HeadingFeature({ enabledHeadingSizes: ["h2", "h3", "h4"] }),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
      HorizontalRuleFeature(),
    ],
  }),
  label: false,
  required: true,
};

export const FAQS_FIELD: Field = {
  name: "faqs",
  label: "FAQs",
  type: "array",
  fields: [
    { name: "question", type: "text", required: true, localized: true },
    { name: "answer", type: "textarea", required: true, localized: true },
  ],
};

export const SEO_FIELDS: Field[] = [
  { name: "seoTitle", type: "text", localized: true, admin: { position: "sidebar" } },
  { name: "seoDescription", type: "textarea", localized: true, admin: { position: "sidebar" } },
];

export const INVENTORY_QUAD_FIELDS: Field[] = [
  { name: "onHand", type: "number", required: true, defaultValue: 0, min: 0, admin: { position: "sidebar" } },
  { name: "reserved", type: "number", required: true, defaultValue: 0, min: 0, admin: { position: "sidebar", readOnly: true } },
  { name: "quarantined", type: "number", required: true, defaultValue: 0, min: 0, admin: { position: "sidebar", readOnly: true } },
];
