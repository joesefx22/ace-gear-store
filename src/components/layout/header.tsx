"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useState } from "react";
import { FiMenu, FiX } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";
import type { MediaAssetDTO } from "@/lib/core/types";

import AccountNavIsland from "@/components/layout/account-nav-island";
import LocaleSwitcher from "@/components/layout/locale-switcher";
import Search from "@/components/layout/search";
import ThemeToggle from "@/components/layout/theme-toggle";
import CartDrawer from "@/features/checkout/cart-drawer";
import { cn, localePath } from "@/lib/core/util";
import { publicEnv } from "@/lib/env/public";

export default function Header({
  locale,
  logo,
}: {
  locale: SupportedLocale;
  logo?: MediaAssetDTO | null;
}) {
  const t = useTranslations("nav");
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navItems = [
    { label: t("padel"), href: localePath(locale, "/padel") },
    { label: t("tennis"), href: localePath(locale, "/tennis") },
    { label: t("shoes"), href: localePath(locale, "/shoes") },
    { label: t("allProducts"), href: localePath(locale, "/categories") },
    { label: t("sell"), href: localePath(locale, "/sell") },
  ];

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-colors duration-200",
        scrolled
          ? "border-border bg-background/95 backdrop-blur-md"
          : "border-transparent bg-background/80 backdrop-blur-sm",
      )}
    >
      <nav className="layout-container flex h-17 items-center justify-between gap-4">
        <Link
          href={localePath(locale, "/")}
          className="flex shrink-0 items-center gap-2 text-lg font-extrabold tracking-tight text-foreground"
        >
          {logo?.url ? (
            <Image
              src={logo.url}
              alt={logo.alt || publicEnv.SITE_NAME}
              width={120}
              height={36}
              className="h-9 w-auto object-contain"
              priority
            />
          ) : (
            <span dir="ltr" className="inline-flex items-baseline tracking-tight">
              Ace Gear<span className="text-accent-primary">.</span>
            </span>
          )}
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-semibold text-foreground/80 transition hover:text-accent-primary"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden w-56 md:block">
            <Search locale={locale} />
          </div>

          <Suspense fallback={null}>
            <LocaleSwitcher locale={locale} />
          </Suspense>

          <ThemeToggle />

          <div className="hidden sm:block">
            <AccountNavIsland locale={locale} />
          </div>

          <CartDrawer locale={locale} />

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={t("menu")}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground lg:hidden"
          >
            {mobileOpen ? <FiX size={20} /> : <FiMenu size={20} />}
          </button>
        </div>
      </nav>

      {mobileOpen ? (
        <div className="border-t border-border bg-background lg:hidden">
          <div className="layout-container flex flex-col gap-3 py-5">
            <Search locale={locale} />
            <div className="flex flex-col gap-1 pt-2">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-2 py-2.5 text-base font-semibold text-foreground hover:bg-surface-2"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="border-t border-border pt-3 sm:hidden">
              <AccountNavIsland locale={locale} />
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
