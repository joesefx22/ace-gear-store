import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { SportType, SupportedLocale } from "@/lib/core/constants";

import { getSportAccent, localePath } from "@/lib/core/util";

const SPORT_BANNER_IMAGE: Partial<Record<SportType, string>> = {
  padel: "/images/cards/padel-card.webp",
  tennis: "/images/cards/tennis-card.webp",
  shoes: "/images/cards/shoes-card.webp",
};

export default async function SportHero({
  locale,
  sport,
  title,
  subtitle,
  totalCount,
  breadcrumbs,
}: {
  locale: SupportedLocale;
  sport?: SportType | null;
  title: string;
  subtitle?: string | null;
  totalCount: number;
  breadcrumbs?: Array<{ label: string; href: string }>;
}) {
  const [tNav, tHome] = await Promise.all([
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "home.sportGateway" }),
  ]);
  const accent = getSportAccent(sport);
  const bannerImg = sport ? SPORT_BANNER_IMAGE[sport] : undefined;
  const arenaTag =
    sport === "padel"
      ? "PADEL ARENA"
      : sport === "tennis"
        ? "TENNIS COURT"
        : sport === "shoes"
          ? "FOOTWORK LAB"
          : "ACE GEAR CATALOG";

  return (
    <section className="relative overflow-hidden border-b border-white/10 bg-[#07090D] text-white">
      {bannerImg ? (
        <div className="pointer-events-none absolute inset-y-0 end-0 w-full opacity-45 md:w-1/2">
          <Image
            src={bannerImg}
            alt={title}
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, #07090D 0%, rgba(7,9,13,0.45) 45%, rgba(7,9,13,0.8) 100%)",
            }}
          />
        </div>
      ) : null}

      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          background: `radial-gradient(ellipse 55% 110% at 15% 50%, ${accent.glow} 0%, transparent 65%)`,
        }}
        aria-hidden="true"
      />

      <div className="layout-container relative z-10 py-12 md:py-16">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center gap-2 text-xs text-white/60"
          >
            <Link href={localePath(locale, "/")} className="hover:text-white">
              {tNav("home")}
            </Link>
            {breadcrumbs.map((crumb, idx) => (
              <span key={crumb.href} className="flex items-center gap-2">
                <span>/</span>
                {idx === breadcrumbs.length - 1 ? (
                  <span className="font-semibold text-white">{crumb.label}</span>
                ) : (
                  <Link href={crumb.href} className="hover:text-white">
                    {crumb.label}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span
              dir="ltr"
              className="num-tabular mb-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest"
              style={{
                borderColor: `${accent.hex}55`,
                color: accent.hex,
                backgroundColor: `${accent.hex}18`,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent.hex }} />
              {arenaTag}
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-2 text-sm text-white/70 sm:text-base">{subtitle}</p>
            ) : null}
          </div>

          <span
            className="num-tabular rounded-full border px-4 py-1.5 text-xs font-bold backdrop-blur-md"
            style={{
              borderColor: accent.hex,
              color: accent.hex,
              backgroundColor: accent.glow,
            }}
          >
            {tHome("productsCount", { count: totalCount })}
          </span>
        </div>
      </div>
    </section>
  );
}
