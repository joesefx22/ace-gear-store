import type { MetadataRoute } from "next";

import { PRODUCT_TYPES, SUPPORTED_LOCALES } from "@/lib/core/constants";
import { querySitemapData } from "@/lib/dal/queries";
import { publicEnv } from "@/lib/env/public";

function buildLocalizedEntries(
  base: string,
  path: string,
  lastModified?: string | Date,
): MetadataRoute.Sitemap {
  const cleanPath = path === "/" ? "" : path;
  return SUPPORTED_LOCALES.map((locale) => ({
    url: `${base}/${locale}${cleanPath}`,
    lastModified: lastModified ? new Date(lastModified) : new Date(),
    alternates: {
      languages: {
        ar: `${base}/ar${cleanPath}`,
        en: `${base}/en${cleanPath}`,
      },
    },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  const staticPaths = [
    "/",
    "/padel",
    "/tennis",
    "/shoes",
    "/shoes/padel",
    "/shoes/tennis",
    "/categories",
    "/sell",
    "/policies/privacy",
    "/policies/terms",
    "/policies/returns",
    ...PRODUCT_TYPES.map((t) => `/padel/${t}`),
    ...PRODUCT_TYPES.map((t) => `/tennis/${t}`),
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.flatMap((p) =>
    buildLocalizedEntries(base, p),
  );

  try {
    const { products, categories } = await querySitemapData();
    for (const c of categories) {
      entries.push(
        ...buildLocalizedEntries(
          base,
          `/category/${encodeURIComponent(c.slug)}`,
          c.updatedAt,
        ),
      );
    }
    for (const p of products) {
      entries.push(
        ...buildLocalizedEntries(
          base,
          `/product/${encodeURIComponent(p.slug)}`,
          p.updatedAt,
        ),
      );
    }
  } catch {
    // Preserve static fallback entries if DB is momentarily unavailable
  }

  return entries;
}
