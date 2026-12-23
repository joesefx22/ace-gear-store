import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import { localePath } from "@/lib/core/util";
import { normalizeEgyptPhoneForWhatsApp } from "@/lib/core/whatsapp";
import { publicEnv } from "@/lib/env/public";

export default async function BentoCta({
  locale,
  whatsappNumber,
}: {
  locale: SupportedLocale;
  whatsappNumber?: string | null;
}) {
  const t = await getTranslations({ locale, namespace: "home.cta" });
  const ArrowIcon = locale === "ar" ? FiArrowLeft : FiArrowRight;

  const wa = normalizeEgyptPhoneForWhatsApp(
    whatsappNumber || publicEnv.WHATSAPP_NUMBER,
  );
  const customHref =
    publicEnv.CUSTOM_FORM_URL ||
    (wa
      ? `https://wa.me/${wa}?text=${encodeURIComponent(
          locale === "en"
            ? "Hello, I would like to request a custom padel/tennis item."
            : "مرحباً، أريد طلب منتج مخصص غير متوفر حالياً.",
        )}`
      : localePath(locale, "/categories"));

  const isExternalCustom = /^https?:\/\//.test(customHref);

  return (
    <section className="layout-container py-16 md:py-20">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Link
          href={localePath(locale, "/sell")}
          className="group flex flex-col justify-between gap-6 rounded-3xl border border-border bg-[#0a0b0e] p-8 text-white transition hover:border-accent-primary md:p-10"
        >
          <div className="space-y-3">
            <h3 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              {t("sellTitle")}
            </h3>
            <p className="max-w-md text-sm leading-relaxed text-[#a1a7b5]">
              {t("sellText")}
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-accent-primary px-6 py-3 text-sm font-bold text-white transition group-hover:bg-accent-primary-hover">
            <span>{t("sellBtn")}</span>
            <ArrowIcon className="h-4 w-4" />
          </span>
        </Link>

        {isExternalCustom ? (
          <a
            href={customHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between gap-6 rounded-3xl border border-border bg-surface p-8 text-foreground transition hover:border-accent-primary md:p-10"
          >
            <div className="space-y-3">
              <h3 className="text-2xl font-extrabold leading-tight sm:text-3xl">
                {t("customTitle")}
              </h3>
              <p className="max-w-md text-sm leading-relaxed text-text-secondary">
                {t("customText")}
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border-strong px-6 py-3 text-sm font-bold text-foreground transition group-hover:border-accent-primary group-hover:text-accent-primary">
              <span>{t("customBtn")}</span>
              <ArrowIcon className="h-4 w-4" />
            </span>
          </a>
        ) : (
          <Link
            href={customHref}
            className="group flex flex-col justify-between gap-6 rounded-3xl border border-border bg-surface p-8 text-foreground transition hover:border-accent-primary md:p-10"
          >
            <div className="space-y-3">
              <h3 className="text-2xl font-extrabold leading-tight sm:text-3xl">
                {t("customTitle")}
              </h3>
              <p className="max-w-md text-sm leading-relaxed text-text-secondary">
                {t("customText")}
              </p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border-strong px-6 py-3 text-sm font-bold text-foreground transition group-hover:border-accent-primary group-hover:text-accent-primary">
              <span>{t("customBtn")}</span>
              <ArrowIcon className="h-4 w-4" />
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
