import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import type { Metadata } from "next";

import ShopPageLayout from "@/features/catalog/shop-page-layout";
import { extractRichTextText, getDecodedSlug } from "@/lib/core/util";
import {
  queryBrands,
  queryCatalogProducts,
  queryCategoryBySlug,
} from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";
import { generateMetadataCategory } from "@/lib/seo/metadata";

type RouteProps = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export async function generateMetadata({
  params,
}: RouteProps): Promise<Metadata> {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  const slug = await getDecodedSlug(Promise.resolve({ slug: resolved.slug }));
  const category = await queryCategoryBySlug(slug, locale);
  if (!category) return { robots: { index: false, follow: false } };
  return generateMetadataCategory(category as any, locale);
}

export default async function CategorySlugPage({
  params,
  searchParams,
}: RouteProps) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  setRequestLocale(locale);
  const slug = await getDecodedSlug(Promise.resolve({ slug: resolved.slug }));
  const filters = await searchParams;
  const page = Math.max(1, Number(filters.page) || 1);

  const category = (await queryCategoryBySlug(slug, locale)) as any;
  if (!category) notFound();

  const [brands, catalog] = await Promise.all([
    queryBrands(locale),
    queryCatalogProducts({
      locale,
      categorySlug: slug,
      brand: filters.brand,
      condition: filters.condition,
      sport: filters.sport,
      type: filters.type,
      minPriceMinor: filters.minPriceMinor,
      maxPriceMinor: filters.maxPriceMinor,
      q: filters.q,
      sort: filters.sort,
      page,
      limit: 12,
    }),
  ]);

  return (
    <ShopPageLayout
      locale={locale}
      title={String(category.title ?? slug)}
      subtitle={extractRichTextText(category.description)}
      basePath={`/category/${slug}`}
      products={catalog.products}
      brands={brands}
      totalCount={catalog.totalCount}
      currentPage={page}
      totalPages={catalog.totalPages}
      searchParams={filters}
    />
  );
}
