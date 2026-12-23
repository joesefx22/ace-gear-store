"use client";

import { useTranslations } from "next-intl";
import { FiX } from "react-icons/fi";

import type { BrandDTO } from "@/lib/core/types";

import { useFilters } from "@/features/catalog/filters/use-filters";
import { parseMinorUnits } from "@/lib/core/money";

export default function ActiveFilters({ brands }: { brands: BrandDTO[] }) {
  const tShop = useTranslations("shop");
  const tEnum = useTranslations("enums");
  const {
    brands: selectedBrands,
    conditions,
    sports,
    types,
    minPriceMinor,
    maxPriceMinor,
    q,
    hasActiveFilters,
    toggleMulti,
    clearKey,
    setMultiple,
    clearAll,
  } = useFilters();

  if (!hasActiveFilters) return null;

  const brandName = (slug: string) =>
    brands.find((b) => b.slug === slug)?.displayName ?? slug;

  const fmtMajor = (minor?: string) => {
    if (!minor) return "—";
    try {
      return (parseMinorUnits(minor) / 100n).toString();
    } catch {
      return minor;
    }
  };

  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];

  for (const slug of selectedBrands) {
    chips.push({
      key: `brand-${slug}`,
      label: `${tShop("brand")}: ${brandName(slug)}`,
      onRemove: () => toggleMulti("brand", slug),
    });
  }
  for (const c of conditions) {
    chips.push({
      key: `cond-${c}`,
      label: `${tShop("condition")}: ${tEnum(`condition.${c}` as any)}`,
      onRemove: () => toggleMulti("condition", c),
    });
  }
  for (const s of sports) {
    chips.push({
      key: `sport-${s}`,
      label: `${tShop("sport")}: ${tEnum(`sport.${s}` as any)}`,
      onRemove: () => toggleMulti("sport", s),
    });
  }
  for (const tp of types) {
    chips.push({
      key: `type-${tp}`,
      label: `${tShop("type")}: ${tEnum(`productType.${tp}` as any)}`,
      onRemove: () => toggleMulti("type", tp),
    });
  }
  if (minPriceMinor || maxPriceMinor) {
    chips.push({
      key: "price",
      label: `${tShop("price")}: ${fmtMajor(minPriceMinor)} – ${fmtMajor(maxPriceMinor)}`,
      onRemove: () =>
        setMultiple(
          { minPriceMinor: null, maxPriceMinor: null },
          { immediate: true },
        ),
    });
  }
  if (q) {
    chips.push({
      key: "q",
      label: `"${q}"`,
      onRemove: () => clearKey("q"),
    });
  }

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground"
        >
          <span>{chip.label}</span>
          <button
            type="button"
            onClick={chip.onRemove}
            aria-label={chip.label}
            className="rounded-full p-0.5 text-text-muted transition hover:bg-error/15 hover:text-error"
          >
            <FiX className="h-3.5 w-3.5" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={clearAll}
        className="rounded-full border border-dashed border-border-strong px-3 py-1.5 text-xs font-semibold text-text-secondary transition hover:border-error hover:text-error"
      >
        {tShop("clearAll")}
      </button>
    </div>
  );
}
