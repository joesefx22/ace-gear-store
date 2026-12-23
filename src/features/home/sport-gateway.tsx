import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import { localePath } from "@/lib/core/util";

export default async function SportGateway({
  locale,
  counts,
}: {
  locale: SupportedLocale;
  counts: { padel: number; tennis: number; shoes: number };
}) {
  const [t, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "home.sportGateway" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);

  const ArrowIcon = locale === "ar" ? FiArrowLeft : FiArrowRight;

  const cards = [
    {
      key: "padel",
      title: tNav("padel"),
      count: counts.padel,
      href: localePath(locale, "/padel"),
      accentBar: "bg-accent-padel",
      badgeClass: "text-accent-padel",
    },
    {
      key: "tennis",
      title: tNav("tennis"),
      count: counts.tennis,
      href: localePath(locale, "/tennis"),
      accentBar: "bg-accent-primary",
      badgeClass: "text-accent-primary",
    },
    {
      key: "shoes",
      title: tNav("shoes"),
      count: counts.shoes,
      href: localePath(locale, "/shoes"),
      accentBar: "bg-accent-shoes",
      badgeClass: "text-accent-shoes",
    },
  ];

  return (
    <section className="layout-container py-16 md:py-20">
      <div className="mb-10 flex flex-col gap-2">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h2>
        <p className="text-sm text-text-secondary sm:text-base">
          {t("subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.key}
            href={card.href}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface p-7 transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-lg"
          >
            <div className={`mb-6 h-1 w-14 rounded-full ${card.accentBar}`} />

            <div>
              <h3 className="text-2xl font-extrabold text-foreground">
                {card.title}
              </h3>
              <p className={`num-tabular mt-1.5 text-xs font-bold ${card.badgeClass}`}>
                {t("productsCount", { count: card.count })}
              </p>
            </div>

            <div className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-foreground transition group-hover:text-accent-primary">
              <span>{t("explore")}</span>
              <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
