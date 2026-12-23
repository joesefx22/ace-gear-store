import type { MetadataRoute } from "next";

import { publicEnv } from "@/lib/env/public";

export default function robots(): MetadataRoute.Robots {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");

  return {
    host: base,
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/preview",
          "/preview/",
          "/ar/account",
          "/en/account",
          "/ar/checkout",
          "/en/checkout",
          "/ar/orders/guest",
          "/en/orders/guest",
          "/*?*q=",
          "/*?*page=",
          "/*?*sort=",
          "/*?*minPrice=",
          "/*?*maxPrice=",
          "/*?*minPriceMinor=",
          "/*?*maxPriceMinor=",
          "/*?*brand=",
          "/*?*condition=",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
