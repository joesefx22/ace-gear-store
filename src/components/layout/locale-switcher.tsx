"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import type { SupportedLocale } from "@/lib/core/constants";

export default function LocaleSwitcher({
  locale,
}: {
  locale: SupportedLocale;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname() || `/${locale}`;
  const searchParams = useSearchParams();

  const targetLocale: SupportedLocale = locale === "ar" ? "en" : "ar";
  const stripped = pathname.replace(/^\/(ar|en)(?=\/|$)/, "") || "";
  const qs = searchParams.toString();
  const href = `/${targetLocale}${stripped}${qs ? `?${qs}` : ""}`;

  return (
    <Link
      href={href}
      hrefLang={targetLocale}
      className="inline-flex h-9 items-center justify-center rounded-lg border border-border px-2.5 text-xs font-bold text-foreground transition hover:border-foreground"
      aria-label={t("switchLocale")}
    >
      {t("switchLocale")}
    </Link>
  );
}
