import { sql } from "@payloadcms/db-postgres/drizzle";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { Badge } from "@/components/ui/badge";
import Price from "@/components/ui/price";
import InstaPayUpload from "@/features/checkout/instapay-upload";
import { hashSecretToken } from "@/lib/auth/guest-tokens";
import { formatDate } from "@/lib/core/util";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function GuestOrderPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const resolved = await params;
  const locale = resolveSupportedLocale(resolved.locale);
  const rawToken = resolved.token;

  if (!rawToken || rawToken.length < 32) notFound();

  const tokenHash = hashSecretToken(rawToken);
  const payload = await getPayload({ config: configPromise });

  const ordRes = await payload.db.drizzle.execute(sql`
    SELECT
      o.id,
      o.status,
      o.fulfillment_status,
      o.payment_method,
      o.total_minor,
      o.subtotal_minor,
      o.shipping_fee_minor,
      o.created_at,
      o.guest_access_expires_at,
      o.guest_access_revoked_at,
      p.status AS payment_status
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.guest_access_token_hash = ${tokenHash}
     LIMIT 1
  `);

  const order = ordRes.rows?.[0] as any;
  if (
    !order ||
    order.guest_access_revoked_at ||
    !order.guest_access_expires_at ||
    new Date(order.guest_access_expires_at) <= new Date()
  ) {
    notFound();
  }

  const itemsRes = await payload.db.drizzle.execute(sql`
    SELECT id, product_snapshot, quantity, line_total_minor
      FROM orders_items
     WHERE _parent_id = ${Number(order.id)}
  `);

  const [tCo, tEnum] = await Promise.all([
    getTranslations({ locale, namespace: "checkout" }),
    getTranslations({ locale, namespace: "enums" }),
  ]);

  return (
    <div className="layout-container max-w-2xl py-10 md:py-14">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
          <div>
            <h1 className="num-tabular text-2xl font-extrabold text-foreground">
              {tCo("orderNumber", { id: order.id })}
            </h1>
            <p className="mt-1 text-xs text-text-muted">
              {formatDate(order.created_at, locale)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">
              {tEnum(`orderStatus.${order.status}`)}
            </Badge>
            <Badge variant={order.payment_status === "paid" ? "success" : "warning"}>
              {tEnum(`paymentStatus.${order.payment_status ?? "pending"}`)}
            </Badge>
            <Badge variant="neutral">
              {tEnum(`fulfillmentStatus.${order.fulfillment_status}`)}
            </Badge>
          </div>
        </div>

        <ul className="divide-y divide-border py-4">
          {(itemsRes.rows ?? []).map((item: any) => {
            const snap = item.product_snapshot ?? {};
            const title =
              locale === "en"
                ? snap.titleEn || snap.titleAr
                : snap.titleAr || snap.titleEn;
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-foreground">{title}</p>
                  {snap.variantLabel ? (
                    <p className="text-xs text-text-muted">{snap.variantLabel}</p>
                  ) : null}
                  <p className="num-tabular text-xs text-text-muted">
                    × {item.quantity}
                  </p>
                </div>
                <Price
                  amountMinor={item.line_total_minor}
                  locale={locale}
                  className="text-sm text-foreground"
                />
              </li>
            );
          })}
        </ul>

        <div className="border-t border-border pt-4 text-sm">
          <div className="flex justify-between font-bold text-foreground">
            <span>{tCo("total")}</span>
            <Price
              amountMinor={order.total_minor}
              locale={locale}
              className="text-lg text-accent-primary"
            />
          </div>
        </div>

        {order.payment_method === "instapay" &&
        order.payment_status === "pending" ? (
          <InstaPayUpload
            orderId={Number(order.id)}
            expectedTotalMinor={String(order.total_minor)}
            guestToken={rawToken}
          />
        ) : null}
      </div>
    </div>
  );
}
