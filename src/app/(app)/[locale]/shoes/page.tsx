import { getTranslations, setRequestLocale } from "next-intl/server";

import ShopPageLayout from "@/features/catalog/shop-page-layout";
import { queryBrands, queryCatalogProducts } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

export default async function ShoesPage({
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

  const [tShop, brands, catalog] = await Promise.all([
    getTranslations({ locale, namespace: "shop" }),
    queryBrands(locale).catch((err) => { console.error("[Catalog Brands Error]", err?.message ?? err); return []; }),
    queryCatalogProducts({
      locale,
      type: "shoes",
      sport: filters.sport,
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
      sport="shoes"
      title={tShop("shoesTitle")}
      subtitle={tShop("shoesSubtitle")}
      basePath="/shoes"
      hideTypeFilter
      products={catalog.products}
      brands={brands}
      totalCount={catalog.totalCount}
      currentPage={page}
      totalPages={catalog.totalPages}
      searchParams={filters}
    />
  );
}
