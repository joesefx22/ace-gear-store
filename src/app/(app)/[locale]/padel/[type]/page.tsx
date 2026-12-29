import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import ShopPageLayout from "@/features/catalog/shop-page-layout";
import { PRODUCT_TYPES, type ProductTypeCode } from "@/lib/core/constants";
import { localePath } from "@/lib/core/util";
import { queryBrands, queryCatalogProducts } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

export default async function PadelTypePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; type: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  setRequestLocale(locale);
  if (!(PRODUCT_TYPES as readonly string[]).includes(resolved.type)) notFound();
  const typeCode = resolved.type as ProductTypeCode;

  const filters = await searchParams;
  const page = Math.max(1, Number(filters.page) || 1);

  const [tEnum, brands, catalog] = await Promise.all([
    getTranslations({ locale, namespace: "enums" }),
    queryBrands(locale),
    queryCatalogProducts({
      locale,
      sport: "padel",
      type: typeCode,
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

  const padelLabel = tEnum("sport.padel");
  const typeLabel = tEnum(`productType.${typeCode}`);

  return (
    <ShopPageLayout
      locale={locale}
      sport="padel"
      title={`${padelLabel} — ${typeLabel}`}
      basePath="/padel"
      activeType={typeCode}
      showTypeChips
      hideSportFilter
      hideTypeFilter
      breadcrumbs={[
        { label: padelLabel, href: localePath(locale, "/padel") },
        { label: typeLabel, href: localePath(locale, `/padel/${typeCode}`) },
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
