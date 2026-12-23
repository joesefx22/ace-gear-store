import { sql } from "@payloadcms/db-postgres/drizzle";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import AccountNav from "@/features/account/account-nav";
import OrdersList from "@/features/account/orders-list";
import { getCachedServerUser } from "@/lib/auth/get-current-user";
import { localePath } from "@/lib/core/util";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);

  const h = await headers();
  const user = await getCachedServerUser(h.get("cookie") ?? "");
  if (!user) redirect(localePath(locale, "/login"));

  const payload = await getPayload({ config: configPromise });
  const res = await payload.db.drizzle.execute(sql`
    SELECT o.id, o.status, o.fulfillment_status, o.payment_method,
           o.total_minor, o.created_at, p.status AS payment_status
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
     WHERE o.customer_id = ${Number(user.id)}
     ORDER BY o.created_at DESC
     LIMIT 50
  `);

  return (
    <div className="layout-container max-w-4xl py-10">
      <AccountNav locale={locale} />
      <OrdersList locale={locale} orders={res.rows ?? []} />
    </div>
  );
}
