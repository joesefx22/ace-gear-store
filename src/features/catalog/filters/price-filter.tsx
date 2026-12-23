"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { useFilters } from "@/features/catalog/filters/use-filters";
import { parseMinorUnits, toMinorFromMajorString } from "@/lib/core/money";

function minorToMajorInput(minor?: string): string {
  if (!minor) return "";
  try {
    const val = parseMinorUnits(minor);
    const whole = val / 100n;
    const frac = val % 100n;
    return frac === 0n
      ? whole.toString()
      : `${whole.toString()}.${frac.toString().padStart(2, "0")}`;
  } catch {
    return "";
  }
}

export default function PriceFilter() {
  const t = useTranslations("shop");
  const { minPriceMinor, maxPriceMinor, setMultiple } = useFilters();

  const [minText, setMinText] = useState(minorToMajorInput(minPriceMinor));
  const [maxText, setMaxText] = useState(minorToMajorInput(maxPriceMinor));

  useEffect(() => {
    setMinText(minorToMajorInput(minPriceMinor));
    setMaxText(minorToMajorInput(maxPriceMinor));
  }, [minPriceMinor, maxPriceMinor]);

  const applyRange = (e: React.FormEvent) => {
    e.preventDefault();
    let nextMin: string | null = null;
    let nextMax: string | null = null;

    if (minText.trim()) {
      try {
        nextMin = toMinorFromMajorString(minText.trim()).toString();
      } catch {
        nextMin = null;
      }
    }

    if (maxText.trim()) {
      try {
        nextMax = toMinorFromMajorString(maxText.trim()).toString();
      } catch {
        nextMax = null;
      }
    }

    if (nextMin && nextMax && BigInt(nextMin) > BigInt(nextMax)) {
      const swap = nextMin;
      nextMin = nextMax;
      nextMax = swap;
    }

    setMultiple(
      { minPriceMinor: nextMin, maxPriceMinor: nextMax },
      { immediate: true },
    );
  };

  return (
    <form onSubmit={applyRange} className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="number"
          min="0"
          step="1"
          dir="ltr"
          value={minText}
          onChange={(e) => setMinText(e.target.value)}
          placeholder={t("minPrice")}
          aria-label={t("minPrice")}
          className="num-tabular mt-0 text-center"
        />
        <Input
          type="number"
          min="0"
          step="1"
          dir="ltr"
          value={maxText}
          onChange={(e) => setMaxText(e.target.value)}
          placeholder={t("maxPrice")}
          aria-label={t("maxPrice")}
          className="num-tabular mt-0 text-center"
        />
      </div>
      <Button type="submit" variant="secondary" size="sm" className="w-full">
        {t("apply")}
      </Button>
    </form>
  );
}
