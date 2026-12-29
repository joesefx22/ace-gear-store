"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FiLogOut } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import { cn, localePath } from "@/lib/core/util";
import { notifyAuthLoggedOut } from "@/lib/providers/ecommerce";

export default function AccountNav({ locale }: { locale: SupportedLocale }) {
  const tAcc = useTranslations("account");
  const tNav = useTranslations("nav");
  const pathname = usePathname() || "";
  const router = useRouter();

  const tabs = [
    { label: tAcc("orders"), href: localePath(locale, "/account/orders") },
    {
      label: tAcc("sellRequests"),
      href: localePath(locale, "/account/sell-requests"),
    },
    { label: tAcc("returns"), href: localePath(locale, "/account/returns") },
  ];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => null);
    notifyAuthLoggedOut();
    router.push(localePath(locale, "/"));
    router.refresh();
  };

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
      <nav className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-semibold transition",
                active
                  ? "border-accent-primary bg-accent-primary text-white"
                  : "border-border bg-surface text-foreground hover:border-foreground",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={handleLogout}
        className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold text-text-secondary transition hover:border-error hover:text-error"
      >
        <FiLogOut className="h-3.5 w-3.5" />
        <span>{tNav("logout")}</span>
      </button>
    </div>
  );
}
