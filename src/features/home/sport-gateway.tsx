import Image from "next/image";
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
      tag: "PADEL ARENA",
      title: tNav("padel"),
      count: counts.padel,
      href: localePath(locale, "/padel"),
      image: "/images/cards/padel-card.webp",
      hex: "#00B8FF",
    },
    {
      key: "tennis",
      tag: "TOUR TENNIS",
      title: tNav("tennis"),
      count: counts.tennis,
      href: localePath(locale, "/tennis"),
      image: "/images/cards/tennis-card.webp",
      hex: "#FF5A26",
    },
    {
      key: "shoes",
      tag: "FOOTWORK LAB",
      title: tNav("shoes"),
      count: counts.shoes,
      href: localePath(locale, "/shoes"),
      image: "/images/cards/shoes-card.webp",
      hex: "#10B981",
    },
  ];

  return (
    <section className="layout-container py-16 md:py-20">
      <div className="mb-10 flex flex-col gap-2">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h2>
        <p className="text-sm text-text-secondary sm:text-base">{t("subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.key}
            href={card.href}
            className="ace-perspective-card group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-3xl border border-white/12 bg-[#0b0f17] p-7 text-white shadow-xl hover:border-white/30"
          >
            {/* Studio Product Photography Background */}
            <Image
              src={card.image}
              alt={card.title}
              fill
              sizes="(min-width: 768px) 33vw, 100vw"
              quality={84}
              className="object-cover object-center opacity-75 transition-transform duration-500 group-hover:scale-105 group-hover:opacity-90"
            />

            {/* Dark Readability Gradient + Sport Rim Glow */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(7,9,13,0.45) 0%, rgba(7,9,13,0.28) 45%, rgba(7,9,13,0.92) 100%)",
              }}
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1 transition-all duration-300 group-hover:h-1.5"
              style={{ backgroundColor: card.hex }}
            />

            {/* Top Tag */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span
                dir="ltr"
                className="num-tabular inline-flex items-center gap-1.5 rounded-full border bg-[#07090D]/75 px-3 py-1 text-[10px] font-bold tracking-widest backdrop-blur-md"
                style={{ borderColor: `${card.hex}66`, color: card.hex }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: card.hex }} />
                {card.tag}
              </span>
              {card.count > 0 ? (
                <span
                  className="num-tabular rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md"
                >
                  {t("productsCount", { count: card.count })}
                </span>
              ) : null}
            </div>

            {/* Bottom Title & CTA */}
            <div className="relative z-10 mt-auto pt-24">
              <h3 className="text-2xl font-extrabold text-white sm:text-3xl">
                {card.title}
              </h3>
              <div
                className="mt-3 inline-flex items-center gap-2 text-sm font-bold transition group-hover:gap-3"
                style={{ color: card.hex }}
              >
                <span>{t("explore")}</span>
                <ArrowIcon className="h-4 w-4" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
