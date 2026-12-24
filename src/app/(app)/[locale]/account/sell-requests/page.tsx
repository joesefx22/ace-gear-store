import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import AccountNav from "@/features/account/account-nav";
import SellRequestsList from "@/features/account/sell-requests-list";
import { getCachedServerUser } from "@/lib/auth/get-current-user";
import { localePath } from "@/lib/core/util";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function AccountSellRequestsPage({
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
  const res = await payload.find({
    collection: "sell-requests",
    where: { customer: { equals: Number(user.id) } },
    sort: "-createdAt",
    depth: 0,
    limit: 50,
    overrideAccess: false,
    user: user as any,
  });

  return (
    <div className="layout-container max-w-4xl py-10">
      <AccountNav locale={locale} />
      <SellRequestsList locale={locale} requests={res.docs} />
    </div>
  );
}
