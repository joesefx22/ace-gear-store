import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";

import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/core/util";

export default async function ReturnsList({
  locale,
  returns,
}: {
  locale: SupportedLocale;
  returns: any[];
}) {
  const [tAcc, tEnum] = await Promise.all([
    getTranslations({ locale, namespace: "account" }),
    getTranslations({ locale, namespace: "enums" }),
  ]);

  if (!returns.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-text-secondary">
        {tAcc("emptyReturns")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {returns.map((ret) => (
        <article
          key={ret.id}
          className="rounded-2xl border border-border bg-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="num-tabular text-sm font-bold text-foreground">
                #{ret.id} —{" "}
                {tAcc("orderNo", {
                  id:
                    typeof ret.order === "object" ? ret.order?.id : ret.order,
                })}
              </h2>
              <p className="text-xs text-text-muted">
                {formatDate(ret.createdAt, locale)}
              </p>
            </div>
            <Badge variant={ret.status === "rejected" ? "error" : "neutral"}>
              {tEnum(`returnStatus.${ret.status}`)}
            </Badge>
          </div>
          <p className="mt-3 text-sm text-text-secondary">{ret.reason}</p>
        </article>
      ))}
    </div>
  );
}
