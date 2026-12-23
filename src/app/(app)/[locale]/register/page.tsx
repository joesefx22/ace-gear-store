import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import AuthShell from "@/features/auth/auth-shell";
import { getCachedServerUser } from "@/lib/auth/get-current-user";
import { localePath } from "@/lib/core/util";
import { resolveSupportedLocale } from "@/lib/intl/request";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolveSupportedLocale(rawLocale);

  const h = await headers();
  const user = await getCachedServerUser(h.get("cookie") ?? "");
  if (user) {
    redirect(
      user.roles?.includes("admin")
        ? "/admin"
        : localePath(locale, "/account/orders"),
    );
  }

  return (
    <Suspense fallback={<div className="layout-container min-h-[60vh] py-12" />}>
      <AuthShell mode="register" locale={locale} />
    </Suspense>
  );
}
