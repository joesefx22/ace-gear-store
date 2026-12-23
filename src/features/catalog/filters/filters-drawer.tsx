"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { FiX } from "react-icons/fi";

import type { BrandDTO } from "@/lib/core/types";

import Button from "@/components/ui/button";
import FiltersSidebar from "@/features/catalog/filters/filters-sidebar";
import { useFilters } from "@/features/catalog/filters/use-filters";

export default function FiltersDrawer({
  open,
  onClose,
  brands,
  hideSportFilter,
  hideTypeFilter,
}: {
  open: boolean;
  onClose: () => void;
  brands: BrandDTO[];
  hideSportFilter?: boolean;
  hideTypeFilter?: boolean;
}) {
  const tShop = useTranslations("shop");
  const { activeCount, clearAll } = useFilters();

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={tShop("filters")}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full flex-col rounded-t-3xl border-t border-border bg-background shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2 text-base font-bold text-foreground">
            <span>{tShop("filters")}</span>
            {activeCount > 0 ? (
              <span className="num-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-primary px-1.5 text-[11px] font-bold text-white">
                {activeCount}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-foreground"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-2">
          <FiltersSidebar
            brands={brands}
            hideSportFilter={hideSportFilter}
            hideTypeFilter={hideTypeFilter}
            embedded
          />
        </div>

        <div className="flex gap-2.5 border-t border-border bg-surface px-5 py-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => {
              clearAll();
              onClose();
            }}
          >
            {tShop("clearAll")}
          </Button>
          <Button variant="primary" className="flex-1" onClick={onClose}>
            {tShop("apply")}
          </Button>
        </div>
      </div>
    </div>
  );
}
