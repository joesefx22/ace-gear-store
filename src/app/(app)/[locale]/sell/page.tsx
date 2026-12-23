import { headers } from "next/headers";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import SellEquipmentForm from "@/features/sell/sell-equipment-form";
import { getCachedServerUser } from "@/lib/auth/get-current-user";
import { localePath } from "@/lib/core/util";
import { queryBrands } from "@/lib/dal/queries";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function SellPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);

  const h = await headers();
  const [user, brands, t, tNav] = await Promise.all([
    getCachedServerUser(h.get("cookie") ?? ""),
    queryBrands(locale).catch(() => []),
    getTranslations({ locale, namespace: "sell" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);

  return (
    <div className="layout-container max-w-3xl py-10 md:py-14">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-text-secondary sm:text-base">
          {t("subtitle")}
        </p>
        <div className="mt-6 grid grid-cols-1 gap-3 text-xs font-semibold sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface p-3">
            {t("step1")}
          </div>
          <div className="rounded-xl border border-border bg-surface p-3">
            {t("step2")}
          </div>
          <div className="rounded-xl border border-border bg-surface p-3">
            {t("step3")}
          </div>
        </div>
      </div>

      {user ? (
        <SellEquipmentForm locale={locale} brands={brands} />
      ) : (
        <div className="rounded-2xl border border-border bg-surface p-10 text-center">
          <p className="text-base font-semibold text-foreground">
            {t("loginRequired")}
          </p>
          <Link
            href={localePath(locale, "/login")}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-accent-primary px-8 text-sm font-bold text-white"
          >
            {tNav("login")}
          </Link>
        </div>
      )}
    </div>
  );
}
