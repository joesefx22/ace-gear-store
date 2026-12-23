import Link from "next/link";
import { getTranslations } from "next-intl/server";

import type { SportType, SupportedLocale } from "@/lib/core/constants";

import { getSportAccent, localePath } from "@/lib/core/util";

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

  return (
    <section className="relative overflow-hidden border-b border-border bg-surface">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background: `radial-gradient(ellipse 60% 90% at 15% 50%, ${accent.glow} 0%, transparent 65%)`,
        }}
        aria-hidden="true"
      />
      <div className="layout-container relative z-10 py-10 md:py-12">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center gap-2 text-xs text-text-muted"
          >
            <Link
              href={localePath(locale, "/")}
              className="hover:text-foreground"
            >
              {tNav("home")}
            </Link>
            {breadcrumbs.map((crumb, idx) => (
              <span key={crumb.href} className="flex items-center gap-2">
                <span>/</span>
                {idx === breadcrumbs.length - 1 ? (
                  <span className="font-medium text-foreground">
                    {crumb.label}
                  </span>
                ) : (
                  <Link href={crumb.href} className="hover:text-foreground">
                    {crumb.label}
                  </Link>
                )}
              </span>
            ))}
          </nav>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div
              className="mb-3 h-1 w-12 rounded-full"
              style={{ backgroundColor: accent.hex }}
            />
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-2 text-sm text-text-secondary sm:text-base">
                {subtitle}
              </p>
            ) : null}
          </div>

          <span
            className="num-tabular rounded-full border px-4 py-1.5 text-xs font-bold"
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
