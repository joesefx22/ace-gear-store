import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";
import type { BrandDTO } from "@/lib/core/types";

import { localePath } from "@/lib/core/util";

const STATIC_PRO_BRANDS: Array<{
  slug: string;
  canonicalName: string;
  displayAr: string;
  svgPath: string;
}> = [
  { slug: "babolat", canonicalName: "Babolat", displayAr: "بابولات", svgPath: "/images/brands/babolat.svg" },
  { slug: "bullpadel", canonicalName: "Bullpadel", displayAr: "بول بادل", svgPath: "/images/brands/bullpadel.svg" },
  { slug: "head", canonicalName: "Head", displayAr: "هيد", svgPath: "/images/brands/head.svg" },
  { slug: "wilson", canonicalName: "Wilson", displayAr: "ويلسون", svgPath: "/images/brands/wilson.svg" },
  { slug: "adidas", canonicalName: "Adidas", displayAr: "أديداس", svgPath: "/images/brands/adidas.svg" },
  { slug: "nox", canonicalName: "Nox", displayAr: "نوكس", svgPath: "/images/brands/nox.svg" },
  { slug: "siux", canonicalName: "Siux", displayAr: "سيوكس", svgPath: "/images/brands/siux.svg" },
  { slug: "asics", canonicalName: "Asics", displayAr: "أسيكس", svgPath: "/images/brands/asics.svg" },
  { slug: "dunlop", canonicalName: "Dunlop", displayAr: "دنلوب", svgPath: "/images/brands/dunlop.svg" },
  { slug: "tecnifibre", canonicalName: "Tecnifibre", displayAr: "تكنيفايبر", svgPath: "/images/brands/tecnifibre.svg" },
];

export default async function BrandsSection({
  locale,
  brands,
}: {
  locale: SupportedLocale;
  brands: BrandDTO[];
}) {
  const t = await getTranslations({ locale, namespace: "home.brands" });

  const resolvedBrands =
    brands.length > 0
      ? brands.map((b) => {
          const fallback = STATIC_PRO_BRANDS.find(
            (s) => s.slug === b.slug.toLowerCase(),
          );
          return {
            id: String(b.id),
            slug: b.slug,
            canonicalName: b.canonicalName,
            displayName: b.displayName,
            logoUrl: b.logo?.url || fallback?.svgPath || null,
          };
        })
      : STATIC_PRO_BRANDS.map((s) => ({
          id: s.slug,
          slug: s.slug,
          canonicalName: s.canonicalName,
          displayName: locale === "ar" ? s.displayAr : s.canonicalName,
          logoUrl: s.svgPath,
        }));

  const trackItems = [...resolvedBrands, ...resolvedBrands];

  return (
    <section className="overflow-hidden border-t border-border/60 py-16 md:py-20">
      <div className="layout-container mb-10 text-center">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h2>
        <p className="mt-2 text-sm text-text-secondary sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <div className="ace-marquee-wrapper relative flex flex-col gap-4" dir="ltr">
        {/* Track 1 */}
        <div className="ace-marquee-track gap-4">
          {trackItems.map((brand, idx) => (
            <Link
              key={`t1-${brand.id}-${idx}`}
              href={`${localePath(locale, "/categories")}?brand=${encodeURIComponent(brand.slug)}`}
              className="group flex min-w-[196px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#0d111a] px-6 py-5 text-center transition hover:border-accent-primary hover:shadow-[0_0_24px_rgba(255,90,38,0.16)]"
            >
              {brand.logoUrl ? (
                <div className="relative h-9 w-36 opacity-85 transition group-hover:opacity-100">
                  <Image
                    src={brand.logoUrl}
                    alt={brand.canonicalName}
                    fill
                    sizes="144px"
                    unoptimized={brand.logoUrl.endsWith(".svg")}
                    className="object-contain"
                  />
                </div>
              ) : (
                <span className="num-tabular text-base font-extrabold uppercase tracking-wider text-white group-hover:text-accent-primary">
                  {brand.canonicalName}
                </span>
              )}
              <span className="text-[11px] font-medium text-white/55">
                {brand.displayName}
              </span>
            </Link>
          ))}
        </div>

        {/* Track 2 (Reverse direction) */}
        <div className="ace-marquee-track--reverse gap-4">
          {[...trackItems].reverse().map((brand, idx) => (
            <Link
              key={`t2-${brand.id}-${idx}`}
              href={`${localePath(locale, "/categories")}?brand=${encodeURIComponent(brand.slug)}`}
              className="group flex min-w-[184px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/8 bg-[#0a0e16] px-5 py-4 text-center opacity-90 transition hover:border-accent-padel hover:opacity-100"
            >
              <span className="num-tabular text-sm font-extrabold uppercase tracking-widest text-white/90 group-hover:text-accent-padel">
                {brand.canonicalName}
              </span>
              <span className="text-[11px] font-medium text-white/45">
                {brand.displayName}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
