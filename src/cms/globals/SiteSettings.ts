import type { GlobalConfig } from "payload";

import { DESCRIPTION_FIELD, FAQS_FIELD, adminOnlyAccess, isAdmin } from "@/cms/collections/base-fields";
import { normalizeFaqs, revalidate } from "@/cms/collections/hooks";

export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  access: { ...adminOnlyAccess, read: () => true },
  admin: { group: "الإعدادات" },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data;
        if (data.home) data.home = normalizeFaqs(data.home as { faqs?: unknown });
        return data;
      },
    ],
    afterChange: [
      async () => {
        try {
          revalidate("site-settings");
          revalidate("bootstrap");
        } catch {}
      },
    ],
  },
  endpoints: [
    {
      path: "/revalidate-bootstrap",
      method: "post",
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: "Forbidden" }, { status: 403 });
        try {
          revalidate("bootstrap");
          revalidate("products-list");
          revalidate("site-settings");
          return Response.json({ ok: true });
        } catch {
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  ],
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: "Home & SEO",
          fields: [
            {
              name: "home",
              type: "group",
              fields: [
                { name: "title", type: "text", required: true, localized: true },
                { name: "tagline", type: "text", localized: true },
                DESCRIPTION_FIELD,
                { name: "imageMeta", type: "upload", relationTo: "media-assets", required: true },
                { name: "logo", type: "upload", relationTo: "media-assets" },
                { name: "heroImage", type: "upload", relationTo: "media-assets" },
                { name: "hero3dModel", label: "Hero 3D Padel Model (.glb)", type: "upload", relationTo: "media3d" },
                { name: "tennis3dModel", label: "Hero 3D Tennis Model (.glb)", type: "upload", relationTo: "media3d" },
                { name: "shoes3dModel", label: "Hero 3D Shoes Model (.glb)", type: "upload", relationTo: "media3d" },
                FAQS_FIELD,
              ],
            },
          ],
        },
        {
          label: "Shipping Rates (Egypt)",
          fields: [
            { name: "defaultShippingFeeMinor", type: "number", required: true, defaultValue: 7500, min: 0 },
            { name: "freeShippingThresholdMinor", type: "number", min: 0 },
            {
              name: "governorateRates",
              type: "array",
              fields: [
                { name: "code", type: "text", required: true },
                { name: "name", type: "text", required: true, localized: true },
                { name: "feeMinor", type: "number", required: true, min: 0 },
                { name: "estimatedDays", type: "text", localized: true },
                { name: "isActive", type: "checkbox", defaultValue: true },
              ],
            },
          ],
        },
        {
          label: "Sources & Custom Orders",
          fields: [
            { name: "sourcesIntro", type: "textarea", localized: true },
            { name: "customOrderInstructions", type: "textarea", localized: true },
          ],
        },
        {
          label: "Policies (AR / EN)",
          fields: [
            {
              name: "policies",
              type: "group",
              fields: [
                { name: "privacy", type: "richText", localized: true },
                { name: "terms", type: "richText", localized: true },
                { name: "returns", type: "richText", localized: true },
              ],
            },
          ],
        },
        {
          label: "Footer & Contact",
          fields: [
            {
              name: "footer",
              type: "group",
              fields: [
                { name: "title", type: "text", localized: true },
                { name: "address", type: "text", localized: true },
                { name: "phone", type: "text" },
                { name: "email", type: "email" },
                { name: "website", type: "text" },
                {
                  name: "social",
                  type: "group",
                  fields: [
                    { name: "instagram", type: "text" },
                    { name: "facebook", type: "text" },
                    { name: "whatsappNumber", type: "text" },
                    { name: "whatsappMessage", type: "text", localized: true },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
