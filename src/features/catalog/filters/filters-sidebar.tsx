"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { FiCheck, FiChevronDown, FiSliders } from "react-icons/fi";

import type { BrandDTO } from "@/lib/core/types";

import PriceFilter from "@/features/catalog/filters/price-filter";
import { useFilters } from "@/features/catalog/filters/use-filters";
import {
  PRODUCT_CONDITIONS,
  PRODUCT_TYPES,
  SPORT_TYPES,
} from "@/lib/core/constants";
import { cn } from "@/lib/core/util";

function FilterGroup({
  title,
  count = 0,
  defaultOpen = true,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border py-4 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-start text-sm font-bold text-foreground"
      >
        <span className="inline-flex items-center gap-2">
          <span>{title}</span>
          {count > 0 ? (
            <span className="num-tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-primary px-1.5 text-[10px] font-bold text-white">
              {count}
            </span>
          ) : null}
        </span>
        <FiChevronDown
          className={cn(
            "h-4 w-4 text-text-muted transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open ? <div className="pt-3">{children}</div> : null}
    </div>
  );
}

function CheckboxGroup({
  options,
  selected,
  onToggle,
}: {
  options: Array<{ value: string; label: string }>;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="flex max-h-60 flex-col gap-1 overflow-y-auto pe-1">
      {options.map((opt) => {
        const checked = selected.includes(opt.value);
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onToggle(opt.value)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start text-sm transition",
              checked
                ? "bg-accent-primary/10 font-semibold text-foreground"
                : "text-text-secondary hover:bg-surface-2 hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition",
                checked
                  ? "border-accent-primary bg-accent-primary text-white"
                  : "border-border-strong bg-background",
              )}
            >
              {checked ? <FiCheck className="h-3 w-3" /> : null}
            </span>
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function FiltersSidebar({
  brands,
  hideSportFilter = false,
  hideTypeFilter = false,
  embedded = false,
}: {
  brands: BrandDTO[];
  hideSportFilter?: boolean;
  hideTypeFilter?: boolean;
  embedded?: boolean;
}) {
  const tShop = useTranslations("shop");
  const tEnum = useTranslations("enums");
  const {
    brands: selectedBrands,
    conditions,
    sports,
    types,
    minPriceMinor,
    maxPriceMinor,
    activeCount,
    toggleMulti,
    clearAll,
  } = useFilters();

  return (
    <div
      className={cn(
        !embedded &&
          "sticky top-24 rounded-2xl border border-border bg-surface px-5 py-2",
      )}
    >
      {!embedded ? (
        <div className="flex items-center justify-between border-b border-border py-3.5">
          <span className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
            <FiSliders className="h-4 w-4 text-accent-primary" />
            <span>{tShop("filters")}</span>
          </span>
          {activeCount > 0 ? (
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-semibold text-text-secondary underline underline-offset-4 hover:text-error"
            >
              {tShop("clearAll")}
            </button>
          ) : null}
        </div>
      ) : null}

      {brands.length > 0 ? (
        <FilterGroup title={tShop("brand")} count={selectedBrands.length}>
          <CheckboxGroup
            options={brands.map((b) => ({
              value: b.slug,
              label: b.displayName,
            }))}
            selected={selectedBrands}
            onToggle={(v) => toggleMulti("brand", v)}
          />
        </FilterGroup>
      ) : null}

      <FilterGroup title={tShop("condition")} count={conditions.length}>
        <CheckboxGroup
          options={PRODUCT_CONDITIONS.map((c) => ({
            value: c,
            label: tEnum(`condition.${c}`),
          }))}
          selected={conditions}
          onToggle={(v) => toggleMulti("condition", v)}
        />
      </FilterGroup>

      {!hideSportFilter ? (
        <FilterGroup title={tShop("sport")} count={sports.length}>
          <CheckboxGroup
            options={SPORT_TYPES.map((s) => ({
              value: s,
              label: tEnum(`sport.${s}`),
            }))}
            selected={sports}
            onToggle={(v) => toggleMulti("sport", v)}
          />
        </FilterGroup>
      ) : null}

      {!hideTypeFilter ? (
        <FilterGroup title={tShop("type")} count={types.length}>
          <CheckboxGroup
            options={PRODUCT_TYPES.map((tp) => ({
              value: tp,
              label: tEnum(`productType.${tp}`),
            }))}
            selected={types}
            onToggle={(v) => toggleMulti("type", tp)}
          />
        </FilterGroup>
      ) : null}

      <FilterGroup
        title={tShop("price")}
        count={minPriceMinor || maxPriceMinor ? 1 : 0}
      >
        <PriceFilter />
      </FilterGroup>
    </div>
  );
}
