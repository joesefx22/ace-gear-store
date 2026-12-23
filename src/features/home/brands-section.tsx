import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";
import type { BrandDTO } from "@/lib/core/types";

import { localePath } from "@/lib/core/util";

export default async function BrandsSection({
  locale,
  brands,
}: {
  locale: SupportedLocale;
  brands: BrandDTO[];
}) {
  if (!brands.length) return null;
  const t = await getTranslations({ locale, namespace: "home.brands" });

  return (
    <section className="layout-container py-16 md:py-20">
      <div className="mb-10 text-center">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h2>
        <p className="mt-2 text-sm text-text-secondary sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
        {brands.map((brand) => (
          <Link
            key={brand.id}
            href={`${localePath(locale, "/categories")}?brand=${encodeURIComponent(brand.slug)}`}
            className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-border bg-surface px-4 py-5 text-center transition hover:-translate-y-0.5 hover:border-accent-primary hover:shadow-sm"
          >
            {brand.logo?.url ? (
              <div className="relative h-10 w-24">
                <Image
                  src={brand.logo.url}
                  alt={brand.displayName}
                  fill
                  sizes="96px"
                  className="object-contain"
                />
              </div>
            ) : (
              <span className="num-tabular text-base font-extrabold uppercase tracking-tight text-foreground group-hover:text-accent-primary">
                {brand.canonicalName}
              </span>
            )}
            <span className="text-xs font-medium text-text-secondary">
              {brand.displayName}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
