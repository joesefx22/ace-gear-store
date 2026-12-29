import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Metadata } from "next";

import ProductDetail from "@/features/catalog/product/product-detail";
import { SUPPORTED_LOCALES } from "@/lib/core/constants";
import { getDecodedSlug } from "@/lib/core/util";
import {
  queryProductBySlug,
  queryTopPublishedProductSlugs,
} from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";
import {
  generateJsonLdBreadcrumbs,
  generateJsonLdProduct,
} from "@/lib/seo/jsonld";
import { generateMetadataProduct } from "@/lib/seo/metadata";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams(): Promise<
  Array<{ locale: string; slug: string }>
> {
  try {
    const slugs = await queryTopPublishedProductSlugs(50);
    return SUPPORTED_LOCALES.flatMap((locale) =>
      slugs.map((slug) => ({ locale, slug })),
    );
  } catch {
    return [];
  }
}

type RouteProps = {
  params: Promise<{ locale: string; slug: string }>;
};

export async function generateMetadata({
  params,
}: RouteProps): Promise<Metadata> {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  const slug = await getDecodedSlug(Promise.resolve({ slug: resolved.slug }));

  const product = await queryProductBySlug(slug, locale);
  if (!product) return { robots: { index: false, follow: false } };

  return generateMetadataProduct(product, locale);
}

export default async function ProductPage({ params }: RouteProps) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  setRequestLocale(locale);
  const slug = await getDecodedSlug(Promise.resolve({ slug: resolved.slug }));

  const product = await queryProductBySlug(slug, locale);
  if (!product) notFound();

  const tNav = await getTranslations({ locale, namespace: "nav" });
  const jsonLd = [
    generateJsonLdProduct(product, locale),
    generateJsonLdBreadcrumbs(
      [
        { name: tNav("home"), path: "/" },
        { name: product.title, path: `/product/${product.slug}` },
      ],
      locale,
    ),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetail product={product} locale={locale} />
    </>
  );
}
