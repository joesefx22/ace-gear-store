import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductSpecsDTO } from "@/lib/core/types";

export default async function ProductSpecs({
  specs,
  locale,
}: {
  specs: ProductSpecsDTO | null;
  locale: SupportedLocale;
}) {
  if (!specs) return null;

  const [tProduct, tSpecs] = await Promise.all([
    getTranslations({ locale, namespace: "product" }),
    getTranslations({ locale, namespace: "enums.specs" }),
  ]);

  const rows: Array<{ label: string; value: string }> = [];

  if (specs.weightGrams) {
    rows.push({ label: tSpecs("weightGrams"), value: `${specs.weightGrams} g` });
  }
  if (specs.balance) {
    rows.push({
      label: tSpecs("balance"),
      value: tSpecs(`values.${specs.balance}` as any),
    });
  }
  if (specs.shape) {
    rows.push({
      label: tSpecs("shape"),
      value: tSpecs(`values.${specs.shape}` as any),
    });
  }
  if (specs.surface) {
    rows.push({
      label: tSpecs("surface"),
      value: tSpecs(`values.${specs.surface}` as any),
    });
  }
  if (specs.core) {
    rows.push({
      label: tSpecs("core"),
      value: tSpecs(`values.${specs.core}` as any),
    });
  }
  if (specs.thicknessMm) {
    rows.push({ label: tSpecs("thicknessMm"), value: `${specs.thicknessMm} mm` });
  }
  if (specs.headSizeCm2) {
    rows.push({ label: tSpecs("headSizeCm2"), value: `${specs.headSizeCm2} cm²` });
  }
  if (specs.lengthCm) {
    rows.push({ label: tSpecs("lengthCm"), value: `${specs.lengthCm} cm` });
  }
  if (specs.stringPattern) {
    rows.push({ label: tSpecs("stringPattern"), value: specs.stringPattern });
  }
  if (specs.courtType) {
    const courtKey = specs.courtType === "hard" ? "hard_court" : specs.courtType;
    rows.push({
      label: tSpecs("courtType"),
      value: tSpecs(`values.${courtKey}` as any),
    });
  }
  if (specs.notes) {
    rows.push({ label: tSpecs("notes"), value: specs.notes });
  }

  if (!rows.length) return null;

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-bold text-foreground">
        {tProduct("specsTitle")}
      </h2>
      <dl className="divide-y divide-border">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-4 py-3 text-sm"
          >
            <dt className="text-text-secondary">{row.label}</dt>
            <dd className="num-tabular text-end font-semibold text-foreground">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
