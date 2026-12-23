"use client";

import { useCart } from "@payloadcms/plugin-ecommerce/client/react";
import { useTranslations } from "next-intl";
import { FiMinus, FiPlus, FiShoppingBag, FiTrash2 } from "react-icons/fi";

import { computeAvailableFromQuad } from "@/lib/core/adapter";

export function OpenCartButton({
  quantity,
  onClick,
}: {
  quantity: number;
  onClick: () => void;
}) {
  const t = useTranslations("nav");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("cart")}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-foreground"
    >
      <FiShoppingBag className="h-4.5 w-4.5" />
      {quantity > 0 ? (
        <span className="num-tabular absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-primary px-1 text-[10px] font-bold text-white">
          {quantity}
        </span>
      ) : null}
    </button>
  );
}

export function CartQuantityControls({ item }: { item: any }) {
  const t = useTranslations("cart");
  const { incrementItem, decrementItem, removeItem, isLoading } = useCart();
  const itemId = item?.id;

  const target =
    item?.variant && typeof item.variant === "object"
      ? item.variant
      : item?.product && typeof item.product === "object"
        ? item.product
        : null;

  const maxAvailable = target ? computeAvailableFromQuad(target) : 99;
  const qty = Number(item?.quantity ?? 1);

  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex h-8 items-center rounded-lg border border-border bg-background">
        <button
          type="button"
          disabled={!itemId || isLoading}
          onClick={() => itemId && decrementItem(itemId)}
          aria-label={t("decrease")}
          className="flex h-full w-8 items-center justify-center text-foreground hover:text-accent-primary disabled:opacity-40"
        >
          <FiMinus className="h-3.5 w-3.5" />
        </button>
        <span className="num-tabular w-7 text-center text-xs font-bold text-foreground">
          {qty}
        </span>
        <button
          type="button"
          disabled={!itemId || isLoading || qty >= maxAvailable}
          onClick={() => itemId && incrementItem(itemId)}
          aria-label={t("increase")}
          className="flex h-full w-8 items-center justify-center text-foreground hover:text-accent-primary disabled:opacity-40"
        >
          <FiPlus className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        type="button"
        disabled={!itemId || isLoading}
        onClick={() => itemId && removeItem(itemId)}
        aria-label={t("remove")}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-error/10 hover:text-error disabled:opacity-40"
      >
        <FiTrash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
