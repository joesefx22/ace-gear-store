"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import Button from "@/components/ui/button";
import { DEFAULT_LOCALE, type SupportedLocale } from "@/lib/core/constants";
import { localePath } from "@/lib/core/util";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("general");
  const params = useParams();
  const locale: SupportedLocale =
    params?.locale === "en" ? "en" : DEFAULT_LOCALE;

  useEffect(() => {
    console.error("[Storefront Error]", error.digest || error.message);
  }, [error]);

  return (
    <div className="layout-container flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="text-2xl font-extrabold text-foreground">
          {t("somethingWentWrong")}
        </h2>
        {error.digest ? (
          <p className="num-tabular mt-3 text-xs text-text-muted" dir="ltr">
            Ref: {error.digest}
          </p>
        ) : null}
        <Button onClick={reset} className="mt-6 w-full">
          {t("tryAgain")}
        </Button>
        <Link
          href={localePath(locale, "/")}
          className="mt-4 inline-block text-sm font-medium text-text-secondary underline underline-offset-4 hover:text-accent-primary"
        >
          {t("goHome")}
        </Link>
      </div>
    </div>
  );
}
