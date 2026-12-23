import { getTranslations } from "next-intl/server";

import type { SupportedLocale } from "@/lib/core/constants";

import { Badge } from "@/components/ui/badge";
import Price from "@/components/ui/price";
import { formatDate } from "@/lib/core/util";

export default async function OrdersList({
  locale,
  orders,
}: {
  locale: SupportedLocale;
  orders: any[];
}) {
  const [tAcc, tEnum] = await Promise.all([
    getTranslations({ locale, namespace: "account" }),
    getTranslations({ locale, namespace: "enums" }),
  ]);

  if (!orders.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-text-secondary">
        {tAcc("emptyOrders")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <article
          key={order.id}
          className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="num-tabular text-base font-extrabold text-foreground">
                {tAcc("orderNo", { id: order.id })}
              </h2>
              <p className="text-xs text-text-muted">
                {formatDate(order.created_at, locale)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="neutral">
                {tEnum(`orderStatus.${order.status}`)}
              </Badge>
              <Badge
                variant={order.payment_status === "paid" ? "success" : "warning"}
              >
                {tEnum(`paymentStatus.${order.payment_status ?? "unpaid"}`)}
              </Badge>
              <Badge variant="neutral">
                {tEnum(`fulfillmentStatus.${order.fulfillment_status}`)}
              </Badge>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-text-secondary">
              {tEnum(`paymentMethod.${order.payment_method}`)}
            </span>
            <Price
              amountMinor={order.total_minor}
              locale={locale}
              className="text-lg text-foreground"
            />
          </div>
        </article>
      ))}
    </div>
  );
}
