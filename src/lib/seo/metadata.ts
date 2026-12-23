import type { Metadata } from "next";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductDetailDTO } from "@/lib/core/types";

import { extractRichTextText, resolveMediaUrl } from "@/lib/core/util";
import { publicEnv } from "@/lib/env/public";

function buildAlternates(path: string, locale: SupportedLocale) {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  const cleanPath = path === "/" ? "" : path;
  return {
    canonical: `${base}/${locale}${cleanPath}`,
    languages: { ar: `${base}/ar${cleanPath}`, en: `${base}/en${cleanPath}` },
  };
}

export function generateMetadataLayout(settings: any, locale: SupportedLocale): Metadata {
  const base = publicEnv.BASE_URL.replace(/\/+$/, "");
  const title = settings?.home?.title || publicEnv.SITE_NAME;
  const description = extractRichTextText(settings?.home?.description);
  const ogImage = resolveMediaUrl(settings?.home?.imageMeta);
  return {
    metadataBase: new URL(base),
    title: { default: title, template: `%s | ${publicEnv.SITE_NAME}` },
    description,
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      title,
      description,
      url: `${base}/${locale}`,
      siteName: publicEnv.SITE_NAME,
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630 }] } : {}),
      locale: locale === "en" ? "en_US" : "ar_EG",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    verification: { google: publicEnv.GOOGLE_SITE_VERIFICATION },
    alternates: buildAlternates("/", locale),
  };
}

export function generateMetadataProduct(
  product: ProductDetailDTO,
  locale: SupportedLocale,
): Metadata {
  const description = extractRichTextText(product.description).slice(0, 160);
  const image = product.primaryImage ?? product.gallery[0]?.media;
  return {
    title: product.title,
    description,
    alternates: buildAlternates(`/product/${encodeURIComponent(product.slug)}`, locale),
    openGraph: {
      title: product.title,
      description,
      locale: locale === "en" ? "en_US" : "ar_EG",
      ...(image
        ? {
            images: [
              {
                url: image.url,
                width: image.width ?? 1200,
                height: image.height ?? 1200,
                alt: image.alt || product.title,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: product.title,
      description,
      ...(image ? { images: [image.url] } : {}),
    },
  };
}

export function generateMetadataCategory(
  category: { slug: string; title?: string | null; description?: unknown; coverImage?: any },
  locale: SupportedLocale,
): Metadata {
  const title = category.title || publicEnv.SITE_NAME;
  const description = extractRichTextText(category.description).slice(0, 160);
  const imageUrl = resolveMediaUrl(category.coverImage);
  return {
    title,
    description,
    alternates: buildAlternates(`/category/${encodeURIComponent(category.slug)}`, locale),
    openGraph: {
      title,
      description,
      locale: locale === "en" ? "en_US" : "ar_EG",
      ...(imageUrl ? { images: [{ url: imageUrl, width: 1200, height: 630 }] } : {}),
    },
  };
}
