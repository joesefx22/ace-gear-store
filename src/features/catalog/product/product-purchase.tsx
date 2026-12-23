"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FiShare2, FiZap } from "react-icons/fi";
import { toast } from "sonner";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductDetailDTO, VariantOptionDTO } from "@/lib/core/types";

import { ConditionBadge } from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Price from "@/components/ui/price";
import AddToCart from "@/features/checkout/add-to-cart";
import QuickOrderModal from "@/features/checkout/quick-order-modal";
import { computeDiscountPercent, parseMinorUnits } from "@/lib/core/money";
import { cn, createUrl } from "@/lib/core/util";

export default function ProductPurchase({
  product,
  locale,
}: {
  product: ProductDetailDTO;
  locale: SupportedLocale;
}) {
  const t = useTranslations("product");
  const tEnum = useTranslations("enums");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [quickOpen, setQuickOpen] = useState(false);

  const hasVariants = product.enableVariants && product.variantGroups.length > 0;

  const selectedVariant = useMemo<VariantOptionDTO | null>(() => {
    if (!hasVariants) return null;
    const rawId = searchParams.get("variant");
    if (!rawId) return null;
    for (const group of product.variantGroups) {
      const hit = group.options.find((o) => String(o.id) === rawId);
      if (hit) return hit;
    }
    return null;
  }, [hasVariants, product.variantGroups, searchParams]);

  const activePriceMinor = selectedVariant
    ? selectedVariant.priceMinor
    : product.priceMinor;
  const activeOriginalMinor = selectedVariant
    ? selectedVariant.originalPriceMinor
    : product.originalPriceMinor;
  const activeAvailable = hasVariants
    ? selectedVariant
      ? selectedVariant.available
      : product.available
    : product.available;

  const discountPct = computeDiscountPercent(
    parseMinorUnits(activePriceMinor),
    activeOriginalMinor ? parseMinorUnits(activeOriginalMinor) : null,
  );

  const conditionLabel =
    product.condition === "used" && product.conditionGrade
      ? `${tEnum("condition.used")} — ${tEnum(`conditionGrade.${product.conditionGrade}`)}`
      : tEnum(`condition.${product.condition}`);

  const canBuyNow = hasVariants
    ? Boolean(selectedVariant && selectedVariant.available > 0)
    : product.available > 0;

  const handleSelectVariant = (variantId: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("variant", String(variantId));
    router.replace(createUrl(pathname, next), { scroll: false });
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: product.title, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(url);
    }
  };

  const handleOpenQuickOrder = () => {
    if (hasVariants && !selectedVariant) {
      toast.error(t("selectVariant"));
      return;
    }
    setQuickOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline gap-3">
          {hasVariants && !selectedVariant ? (
            <Price
              minMinor={product.priceRangeMinor.min}
              maxMinor={product.priceRangeMinor.max}
              locale={locale}
              className="text-3xl text-foreground"
            />
          ) : (
            <Price
              amountMinor={activePriceMinor}
              locale={locale}
              className="text-3xl text-foreground"
            />
          )}

          {discountPct && activeOriginalMinor ? (
            <>
              <Price
                amountMinor={activeOriginalMinor}
                locale={locale}
                className="text-base font-medium text-text-muted line-through"
              />
              <span className="num-tabular rounded-full bg-error/15 px-2.5 py-0.5 text-xs font-bold text-error">
                -{discountPct}%
              </span>
            </>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3.5">
          <div className="flex items-center justify-between gap-2">
            <ConditionBadge
              condition={product.condition}
              conditionGrade={product.conditionGrade}
              label={conditionLabel}
              size="md"
            />
            <span
              className={cn(
                "text-xs font-bold",
                activeAvailable <= 0
                  ? "text-error"
                  : activeAvailable < 5
                    ? "text-warning"
                    : "text-success",
              )}
            >
              {activeAvailable <= 0
                ? t("outOfStock")
                : activeAvailable < 5
                  ? t("onlyLeft", { count: activeAvailable })
                  : t("inStock")}
            </span>
          </div>
          {product.conditionNotes ? (
            <p className="text-xs leading-relaxed text-text-secondary">
              {product.conditionNotes}
            </p>
          ) : null}
        </div>

        {hasVariants ? (
          <div className="space-y-4">
            {product.variantGroups.map((group) => (
              <div key={group.typeId}>
                <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-text-secondary">
                  {group.typeLabel}
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.options.map((opt) => {
                    const isSelected = selectedVariant?.id === opt.id;
                    const out = opt.available <= 0;
                    return (
                      <Button
                        key={opt.id}
                        variant="select"
                        size="clear"
                        selected={isSelected}
                        disabled={out}
                        onClick={() => handleSelectVariant(opt.id)}
                        className="flex min-w-[82px] flex-col items-center gap-0.5 rounded-xl px-4 py-2.5 text-xs"
                      >
                        <span className="text-sm font-bold">{opt.label}</span>
                        <Price
                          amountMinor={opt.priceMinor}
                          locale={locale}
                          className="text-[11px] font-medium opacity-80"
                        />
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 pt-1">
          <div className="flex w-full items-center gap-2.5">
            <AddToCart
              productId={product.id}
              variantId={selectedVariant?.id ?? null}
              available={activeAvailable}
              requireVariantSelection={hasVariants && !selectedVariant}
              locale={locale}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="icon"
              onClick={handleShare}
              aria-label={t("share")}
              className="h-12 w-12 shrink-0 rounded-xl"
            >
              <FiShare2 className="h-5 w-5" />
            </Button>
          </div>

          <Button
            variant="outline"
            size="lg"
            disabled={!canBuyNow && !hasVariants}
            onClick={handleOpenQuickOrder}
            eventName="open_quick_order"
            className="w-full"
          >
            <FiZap className="h-4 w-4 text-accent-primary" />
            <span>{t("quickBuy")}</span>
          </Button>
        </div>
      </div>

      {/* Sticky Mobile Buy Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 shadow-2xl backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs text-text-secondary">
              {selectedVariant ? selectedVariant.label : product.title}
            </div>
            <Price
              amountMinor={activePriceMinor}
              locale={locale}
              className="text-base text-foreground"
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <AddToCart
              productId={product.id}
              variantId={selectedVariant?.id ?? null}
              available={activeAvailable}
              requireVariantSelection={hasVariants && !selectedVariant}
              locale={locale}
              className="h-10 px-4 text-xs"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenQuickOrder}
              disabled={!canBuyNow && !hasVariants}
              className="h-10 px-3"
              aria-label={t("quickBuy")}
            >
              <FiZap className="h-4 w-4 text-accent-primary" />
            </Button>
          </div>
        </div>
      </div>

      <QuickOrderModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        locale={locale}
        product={{
          id: product.id,
          title: product.title,
          variantId: selectedVariant?.id ?? null,
          variantLabel: selectedVariant?.label ?? null,
          priceMinor: activePriceMinor,
          image: product.primaryImage ?? product.gallery[0]?.media ?? null,
        }}
      />
    </>
  );
}
