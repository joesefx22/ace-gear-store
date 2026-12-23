import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getCachedServerUser } from "@/lib/auth/get-current-user";
import { localePath } from "@/lib/core/util";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function AccountIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);

  const h = await headers();
  const user = await getCachedServerUser(h.get("cookie") ?? "");
  if (!user) redirect(localePath(locale, "/login"));
  if (user.roles?.includes("admin")) redirect("/admin");
  redirect(localePath(locale, "/account/orders"));
}
