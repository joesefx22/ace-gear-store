"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FiSliders } from "react-icons/fi";

import type { BrandDTO } from "@/lib/core/types";

import ActiveFilters from "@/features/catalog/filters/active-filters";
import FiltersDrawer from "@/features/catalog/filters/filters-drawer";
import { useFilters } from "@/features/catalog/filters/use-filters";
import { SORT_OPTIONS, type SortOption } from "@/lib/core/constants";

export default function FiltersToolbar({
  brands,
  displayedCount,
  totalCount,
  hideSportFilter,
  hideTypeFilter,
}: {
  brands: BrandDTO[];
  displayedCount: number;
  totalCount: number;
  hideSportFilter?: boolean;
  hideTypeFilter?: boolean;
}) {
  const tShop = useTranslations("shop");
  const { sort, setSingle, activeCount } = useFilters();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition hover:border-foreground lg:hidden"
          >
            <FiSliders className="h-4 w-4 text-accent-primary" />
            <span>{tShop("filters")}</span>
            {activeCount > 0 ? (
              <span className="num-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-primary px-1.5 text-[10px] font-bold text-white">
                {activeCount}
              </span>
            ) : null}
          </button>

          <p className="num-tabular text-xs font-medium text-text-secondary sm:text-sm">
            {tShop("showing", { count: displayedCount, total: totalCount })}
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-text-secondary sm:text-sm">
          <span>{tShop("sortLabel")}</span>
          <select
            value={sort}
            onChange={(e) =>
              setSingle("sort", e.target.value as SortOption, true)
            }
            className="h-10 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-foreground outline-none focus:border-accent-primary"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {tShop(`sort.${opt}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ActiveFilters brands={brands} />

      <FiltersDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        brands={brands}
        hideSportFilter={hideSportFilter}
        hideTypeFilter={hideTypeFilter}
      />
    </>
  );
}
