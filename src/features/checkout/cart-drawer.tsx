"use client";

import { useCart } from "@payloadcms/plugin-ecommerce/client/react";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { FiShoppingBag, FiX } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import Price from "@/components/ui/price";
import {
  CartQuantityControls,
  OpenCartButton,
} from "@/features/checkout/cart-controls";
import { getCartTotalQuantity } from "@/lib/core/adapter";
import { multiplyMinorByQty, parseMinorUnits } from "@/lib/core/money";
import { cn, localePath, resolveMediaUrl } from "@/lib/core/util";

export const CART_OPEN_EVENT = "ace:cart-open";

export function openCart(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_OPEN_EVENT));
  }
}

export default function CartDrawer({ locale }: { locale: SupportedLocale }) {
  const t = useTranslations("cart");
  const { cart } = useCart();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onOpen = () => setOpen(true);
    window.addEventListener(CART_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(CART_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onEsc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  const items = useMemo(
    () => (Array.isArray(cart?.items) ? cart.items : []),
    [cart?.items],
  );

  const totalQty = useMemo(() => getCartTotalQuantity(items), [items]);

  const subtotalMinor = useMemo(() => {
    let sum = 0n;
    for (const item of items as any[]) {
      const p = typeof item.product === "object" ? item.product : null;
      const v = typeof item.variant === "object" ? item.variant : null;
      const raw = v?.priceMinor ?? p?.priceMinor;
      if (raw !== undefined && raw !== null) {
        try {
          sum += multiplyMinorByQty(
            parseMinorUnits(raw),
            Number(item.quantity ?? 1),
          );
        } catch {}
      }
    }
    return sum;
  }, [items]);

  if (!mounted) {
    return (
      <div className="h-10 w-10 rounded-full border border-border bg-surface" />
    );
  }

  return (
    <>
      <OpenCartButton quantity={totalQty} onClick={() => setOpen(true)} />

      {open ? (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
        />
      ) : null}

      <aside
        role="dialog"
        aria-modal="true"
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 end-0 z-50 flex w-full max-w-sm flex-col border-s border-border bg-surface shadow-2xl transition-transform duration-300",
          open
            ? "translate-x-0"
            : "pointer-events-none ltr:translate-x-full rtl:-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <span className="text-base font-bold text-foreground">
            {t("title")}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-2 hover:text-foreground"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <FiShoppingBag className="h-12 w-12 text-text-muted" />
            <p className="text-sm font-semibold text-text-secondary">
              {t("empty")}
            </p>
            <Link
              href={localePath(locale, "/categories")}
              onClick={() => setOpen(false)}
              className="rounded-full bg-accent-primary px-6 py-2.5 text-sm font-bold text-white"
            >
              {t("browse")}
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5">
              {(items as any[]).map((item, idx) => {
                const product =
                  typeof item.product === "object" ? item.product : null;
                const variant =
                  typeof item.variant === "object" ? item.variant : null;
                if (!product) return null;

                const imageUrl = resolveMediaUrl(product.primaryImage);
                const unitMinor =
                  variant?.priceMinor ?? product.priceMinor ?? 0;

                return (
                  <li key={item.id ?? idx} className="flex gap-3.5 py-4">
                    <Link
                      href={localePath(locale, `/product/${product.slug}`)}
                      onClick={() => setOpen(false)}
                      className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-studio"
                    >
                      {imageUrl ? (
                        <Image
                          src={imageUrl}
                          alt={product.title || ""}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : null}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                      <div>
                        <Link
                          href={localePath(locale, `/product/${product.slug}`)}
                          onClick={() => setOpen(false)}
                          className="line-clamp-2 text-sm font-semibold text-foreground hover:text-accent-primary"
                        >
                          {product.title}
                        </Link>
                        {variant?.sku ? (
                          <p className="num-tabular mt-0.5 text-[11px] text-text-muted">
                            {variant.sku}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <Price
                          amountMinor={unitMinor}
                          locale={locale}
                          className="text-sm text-foreground"
                        />
                        <CartQuantityControls item={item} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-border bg-background p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-medium text-text-secondary">
                  {t("total")}
                </span>
                <Price
                  amountMinor={subtotalMinor}
                  locale={locale}
                  className="text-xl text-foreground"
                />
              </div>
              <Link
                href={localePath(locale, "/checkout")}
                onClick={() => setOpen(false)}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-accent-primary text-sm font-bold text-white transition hover:bg-accent-primary-hover"
              >
                {t("checkout")}
              </Link>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
