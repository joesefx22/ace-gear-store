import { getTranslations, setRequestLocale } from "next-intl/server";

import ShopPageLayout from "@/features/catalog/shop-page-layout";
import { queryBrands, queryCatalogProducts } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

export default async function TennisPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);
  setRequestLocale(locale);
  const filters = await searchParams;
  const page = Math.max(1, Number(filters.page) || 1);

  const [tEnum, brands, catalog] = await Promise.all([
    getTranslations({ locale, namespace: "enums.sport" }),
    queryBrands(locale).catch((err) => { console.error("[Catalog Brands Error]", err?.message ?? err); return []; }),
    queryCatalogProducts({
      locale,
      sport: "tennis",
      type: filters.type,
      brand: filters.brand,
      condition: filters.condition,
      minPriceMinor: filters.minPriceMinor,
      maxPriceMinor: filters.maxPriceMinor,
      q: filters.q,
      sort: filters.sort,
      page,
      limit: 12,
    }).catch((err) => { console.error("[Catalog Query Error — run pnpm db:migrate]", err?.message ?? err); return { products: [], totalCount: 0, totalPages: 0 }; }),
  ]);

  return (
    <ShopPageLayout
      locale={locale}
      sport="tennis"
      title={tEnum("tennis")}
      basePath="/tennis"
      showTypeChips
      hideSportFilter
      products={catalog.products}
      brands={brands}
      totalCount={catalog.totalCount}
      currentPage={page}
      totalPages={catalog.totalPages}
      searchParams={filters}
    />
  );
}
