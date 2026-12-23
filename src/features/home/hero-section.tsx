import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FiArrowLeft, FiArrowRight, FiCheckCircle } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";
import type { MediaAssetDTO } from "@/lib/core/types";

import HeroSearch from "@/features/home/hero-search";
import { localePath } from "@/lib/core/util";

export default async function HeroSection({
  locale,
  heroImage,
  tagline,
}: {
  locale: SupportedLocale;
  heroImage?: MediaAssetDTO | null;
  tagline?: string | null;
}) {
  const [t, tBrand] = await Promise.all([
    getTranslations({ locale, namespace: "hero" }),
    getTranslations({ locale, namespace: "brand" }),
  ]);

  const ArrowIcon = locale === "ar" ? FiArrowLeft : FiArrowRight;

  return (
    <section className="relative overflow-hidden bg-[#0a0b0e] text-[#f7f7f5]">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        aria-hidden="true"
        style={{
          backgroundImage:
            "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
      <div
        className="pointer-events-none absolute -top-24 start-1/2 h-96 w-[38rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(255, 90, 38, 0.55) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="layout-container relative z-10 grid grid-cols-1 items-center gap-10 py-14 md:py-20 lg:grid-cols-12 lg:gap-12 lg:py-24">
        <div className="flex flex-col items-start gap-6 lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/6 px-3.5 py-1.5 text-xs font-semibold text-white/85">
            <FiCheckCircle className="h-3.5 w-3.5 text-accent-primary" />
            {tagline || tBrand("tagline")}
          </span>

          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            <span className="block">{t("titleLine1")}</span>
            <span className="mt-1 block italic text-white/90">
              {t("titleLine2")}
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#a1a7b5] sm:text-lg">
            {t("subtitle")}
          </p>

          <HeroSearch locale={locale} />

          <div className="flex w-full flex-col gap-3 pt-1 sm:w-auto sm:flex-row">
            <Link
              href={localePath(locale, "/categories")}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent-primary px-8 text-sm font-bold text-white transition hover:bg-accent-primary-hover"
            >
              <span>{t("shopNow")}</span>
              <ArrowIcon className="h-4 w-4" />
            </Link>
            <Link
              href={localePath(locale, "/sell")}
              className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 bg-white/5 px-8 text-sm font-semibold text-white transition hover:border-white/50 hover:bg-white/10"
            >
              {t("sellGear")}
            </Link>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs text-[#a1a7b5]">
            <span>• {tBrand("authenticity")}</span>
            <span>• {tBrand("fastShipping")}</span>
            <span>• {tBrand("returns14")}</span>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#f2f2f0] shadow-2xl">
            {heroImage?.url ? (
              <Image
                src={heroImage.url}
                alt={heroImage.alt || tBrand("name")}
                fill
                priority
                sizes="(min-width: 1024px) 420px, 90vw"
                quality={84}
                className="object-cover transition-transform duration-700 hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#181b22] to-[#0a0b0e] p-8 text-center">
                <span className="text-2xl font-extrabold tracking-tight text-white">
                  ACE GEAR<span className="text-accent-primary">.</span>
                </span>
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-center justify-between rounded-2xl border border-black/10 bg-white/90 px-4 py-2.5 text-xs font-semibold text-[#0d0e11] backdrop-blur-md">
              <span>{tBrand("name")}</span>
              <span className="num-tabular text-accent-primary">EGP</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
