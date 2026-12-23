import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";

import { Badge } from "@/components/ui/badge";
import Price from "@/components/ui/price";
import { formatDate } from "@/lib/core/util";

export default async function SellRequestsList({
  locale,
  requests,
}: {
  locale: SupportedLocale;
  requests: any[];
}) {
  const [tAcc, tEnum] = await Promise.all([
    getTranslations({ locale, namespace: "account" }),
    getTranslations({ locale, namespace: "enums" }),
  ]);

  if (!requests.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-text-secondary">
        {tAcc("emptySell")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {requests.map((req) => (
        <article
          key={req.id}
          className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="num-tabular text-xs font-bold text-text-muted">
                {tAcc("requestNo", { id: req.id })}
              </span>
              <h2 className="mt-0.5 text-base font-bold text-foreground">
                {req.title}
              </h2>
              <p className="text-xs text-text-muted">
                {formatDate(req.createdAt, locale)}
              </p>
            </div>
            <Badge
              variant={
                req.status === "completed"
                  ? "success"
                  : req.status === "rejected" || req.status === "cancelled"
                    ? "error"
                    : "primary"
              }
            >
              {tEnum(`sellStatus.${req.status}`)}
            </Badge>
          </div>

          <div className="mt-4 flex flex-wrap gap-6 border-t border-border pt-3 text-sm">
            <div>
              <span className="text-xs text-text-muted">
                {locale === "en" ? "Asking" : "السعر المطلوب"}
              </span>
              <Price
                amountMinor={req.askingPriceMinor}
                locale={locale}
                className="block text-sm text-foreground"
              />
            </div>
            {req.offeredPriceMinor != null ? (
              <div>
                <span className="text-xs text-text-muted">
                  {locale === "en" ? "Our Offer" : "عرض المتجر"}
                </span>
                <Price
                  amountMinor={req.offeredPriceMinor}
                  locale={locale}
                  className="block text-sm text-accent-primary"
                />
              </div>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}
