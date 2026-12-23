import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import type {
  ProductTypeCode,
  SportType,
  SupportedLocale,
} from "@/lib/core/constants";
import type { BrandDTO, ProductCardDTO } from "@/lib/core/types";

import FiltersSidebar from "@/features/catalog/filters/filters-sidebar";
import FiltersToolbar from "@/features/catalog/filters/filters-toolbar";
import ProductCard from "@/features/catalog/product-card";
import ProductTypeChips from "@/features/catalog/product-type-chips";
import SportHero from "@/features/catalog/sport-hero";
import { cn, localePath } from "@/lib/core/util";

export default async function ShopPageLayout({
  locale,
  sport,
  title,
  subtitle,
  basePath,
  activeType,
  breadcrumbs,
  products,
  brands,
  totalCount,
  currentPage,
  totalPages,
  searchParams,
  showTypeChips = false,
  hideSportFilter = false,
  hideTypeFilter = false,
}: {
  locale: SupportedLocale;
  sport?: SportType | null;
  title: string;
  subtitle?: string | null;
  basePath: string;
  activeType?: ProductTypeCode | null;
  breadcrumbs?: Array<{ label: string; href: string }>;
  products: ProductCardDTO[];
  brands: BrandDTO[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  searchParams: Record<string, string | undefined>;
  showTypeChips?: boolean;
  hideSportFilter?: boolean;
  hideTypeFilter?: boolean;
}) {
  const tShop = await getTranslations({ locale, namespace: "shop" });

  const buildPageHref = (pageNum: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v && k !== "page") qs.set(k, v);
    }
    qs.set("page", String(pageNum));
    return `${localePath(locale, `${basePath}${activeType ? `/${activeType}` : ""}`)}?${qs.toString()}`;
  };

  return (
    <div>
      <SportHero
        locale={locale}
        sport={sport}
        title={title}
        subtitle={subtitle}
        totalCount={totalCount}
        breadcrumbs={breadcrumbs}
      />

      {showTypeChips ? (
        <ProductTypeChips
          locale={locale}
          basePath={basePath}
          activeType={activeType}
        />
      ) : null}

      <div className="layout-container py-8 md:py-10">
        <Suspense fallback={<div className="mb-6 h-12 rounded-xl bg-surface-2" />}>
          <FiltersToolbar
            brands={brands}
            displayedCount={products.length}
            totalCount={totalCount}
            hideSportFilter={hideSportFilter}
            hideTypeFilter={hideTypeFilter}
          />
        </Suspense>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block">
            <Suspense fallback={<div className="h-96 rounded-2xl bg-surface-2" />}>
              <FiltersSidebar
                brands={brands}
                hideSportFilter={hideSportFilter}
                hideTypeFilter={hideTypeFilter}
              />
            </Suspense>
          </aside>

          <div>
            {products.length > 0 ? (
              <div
                data-testid="products-grid"
                className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 xl:grid-cols-4"
              >
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    locale={locale}
                  />
                ))}
              </div>
            ) : (
              <div
                data-testid="no-products"
                className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-20 text-center"
              >
                <p className="text-lg font-bold text-foreground">
                  {tShop("noProducts")}
                </p>
                <p className="mt-2 text-sm text-text-secondary">
                  {tShop("noProductsHint")}
                </p>
                <Link
                  href={localePath(locale, basePath)}
                  className="mt-6 rounded-full bg-accent-primary px-6 py-2.5 text-sm font-bold text-white transition hover:bg-accent-primary-hover"
                >
                  {tShop("resetFilters")}
                </Link>
              </div>
            )}

            {totalPages > 1 ? (
              <nav
                aria-label="Pagination"
                className="mt-10 flex flex-wrap items-center justify-center gap-2"
              >
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (pageNum) => {
                    const active = pageNum === currentPage;
                    return (
                      <Link
                        key={pageNum}
                        href={buildPageHref(pageNum)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "num-tabular flex h-10 w-10 items-center justify-center rounded-full border text-sm font-bold transition",
                          active
                            ? "border-accent-primary bg-accent-primary text-white"
                            : "border-border bg-surface text-foreground hover:border-foreground",
                        )}
                      >
                        {pageNum}
                      </Link>
                    );
                  },
                )}
              </nav>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
