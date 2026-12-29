import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import ShopPageLayout from "@/features/catalog/shop-page-layout";
import { localePath } from "@/lib/core/util";
import { queryBrands, queryCatalogProducts } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

export default async function ShoesSportPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; sport: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  setRequestLocale(locale);
  if (resolved.sport !== "padel" && resolved.sport !== "tennis") notFound();

  const filters = await searchParams;
  const page = Math.max(1, Number(filters.page) || 1);

  const [tShop, tEnum, brands, catalog] = await Promise.all([
    getTranslations({ locale, namespace: "shop" }),
    getTranslations({ locale, namespace: "enums.sport" }),
    queryBrands(locale),
    queryCatalogProducts({
      locale,
      sport: resolved.sport,
      type: "shoes",
      brand: filters.brand,
      condition: filters.condition,
      minPriceMinor: filters.minPriceMinor,
      maxPriceMinor: filters.maxPriceMinor,
      q: filters.q,
      sort: filters.sort,
      page,
      limit: 12,
    }),
  ]);

  const sportLabel = tEnum(resolved.sport);

  return (
    <ShopPageLayout
      locale={locale}
      sport={resolved.sport}
      title={`${tShop("shoesTitle")} — ${sportLabel}`}
      basePath={`/shoes/${resolved.sport}`}
      hideSportFilter
      hideTypeFilter
      breadcrumbs={[
        { label: tShop("shoesTitle"), href: localePath(locale, "/shoes") },
        {
          label: sportLabel,
          href: localePath(locale, `/shoes/${resolved.sport}`),
        },
      ]}
      products={catalog.products}
      brands={brands}
      totalCount={catalog.totalCount}
      currentPage={page}
      totalPages={catalog.totalPages}
      searchParams={filters}
    />
  );
}
