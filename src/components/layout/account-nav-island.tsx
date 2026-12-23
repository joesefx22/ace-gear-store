"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { FiUser } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import { localePath } from "@/lib/core/util";

const AUTH_HINT_COOKIE = "ace_auth";

function hasVisualAuthHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim() === `${AUTH_HINT_COOKIE}=1`);
}

/**
 * Client-only visual island (V2.2.2 ISR Contract):
 * - Zero `cookies()` calls on the server -> preserves ISR across all storefront pages.
 * - Zero `/api/users/me` network calls for anonymous visitors.
 * - Always links to `/{locale}/account` where the server authoritatively checks HttpOnly session.
 */
export default function AccountNavIsland({
  locale,
}: {
  locale: SupportedLocale;
}) {
  const t = useTranslations("nav");
  const [signedInHint, setSignedInHint] = useState(false);

  useEffect(() => {
    setSignedInHint(hasVisualAuthHint());
  }, []);

  return (
    <Link
      href={localePath(locale, "/account")}
      className={
        signedInHint
          ? "inline-flex items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-foreground transition hover:border-accent-primary hover:text-accent-primary"
          : "inline-flex items-center gap-1.5 rounded-full bg-accent-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-accent-primary-hover"
      }
    >
      <FiUser className="h-3.5 w-3.5" />
      <span>{signedInHint ? t("account") : t("login")}</span>
    </Link>
  );
}
