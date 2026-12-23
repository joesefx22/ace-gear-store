"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import type { SupportedLocale } from "@/lib/core/constants";

import Price from "@/components/ui/price";
import { resolveMediaUrl } from "@/lib/core/util";

export default function CheckoutSummary({
  locale,
  items,
  subtotalMinor,
  shippingFeeMinor,
  freeShippingApplied,
  totalMinor,
}: {
  locale: SupportedLocale;
  items: any[];
  subtotalMinor: bigint;
  shippingFeeMinor: bigint;
  freeShippingApplied: boolean;
  totalMinor: bigint;
}) {
  const t = useTranslations("checkout");

  return (
    <div className="rounded-2xl border border-border bg-surface p-6">
      <h2 className="mb-5 text-lg font-bold text-foreground">
        {t("yourCart")}
      </h2>

      <ul className="divide-y divide-border">
        {items.map((item, idx) => {
          const product = typeof item.product === "object" ? item.product : null;
          const variant = typeof item.variant === "object" ? item.variant : null;
          if (!product) return null;

          const imageUrl = resolveMediaUrl(product.primaryImage);
          const unitMinor = variant?.priceMinor ?? product.priceMinor ?? 0;

          return (
            <li
              key={item.id ?? idx}
              className="flex items-center gap-3.5 py-3.5"
            >
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-studio">
                {imageUrl ? (
                  <Image
                    src={imageUrl}
                    alt={product.title || ""}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold text-foreground">
                  {product.title}
                </p>
                <p className="num-tabular text-xs text-text-muted">
                  × {item.quantity}
                </p>
              </div>
              <Price
                amountMinor={unitMinor}
                locale={locale}
                className="text-sm text-foreground"
              />
            </li>
          );
        })}
      </ul>

      <dl className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
        <div className="flex items-center justify-between text-text-secondary">
          <dt>{t("subtotal")}</dt>
          <dd>
            <Price
              amountMinor={subtotalMinor}
              locale={locale}
              className="text-sm font-semibold text-foreground"
            />
          </dd>
        </div>
        <div className="flex items-center justify-between text-text-secondary">
          <dt>{t("shipping")}</dt>
          <dd>
            {freeShippingApplied ? (
              <span className="font-bold text-success">{t("freeShipping")}</span>
            ) : (
              <Price
                amountMinor={shippingFeeMinor}
                locale={locale}
                className="text-sm font-semibold text-foreground"
              />
            )}
          </dd>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-3 text-base font-bold text-foreground">
          <dt>{t("total")}</dt>
          <dd>
            <Price
              amountMinor={totalMinor}
              locale={locale}
              className="text-xl text-accent-primary"
            />
          </dd>
        </div>
      </dl>
    </div>
  );
}
