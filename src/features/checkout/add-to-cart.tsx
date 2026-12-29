"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FiShoppingBag } from "react-icons/fi";
import { toast } from "sonner";

import type { SupportedLocale } from "@/lib/core/constants";

import Button from "@/components/ui/button";
import { openCart } from "@/features/checkout/cart-drawer";
import { cn } from "@/lib/core/util";
import { useStoreCart } from "@/lib/providers/ecommerce";

export default function AddToCart({
  productId,
  variantId,
  available,
  requireVariantSelection,
  locale: _locale,
  className,
}: {
  productId: number;
  variantId: number | null;
  available: number;
  requireVariantSelection: boolean;
  locale: SupportedLocale;
  className?: string;
}) {
  const t = useTranslations("product");
  const { addItem, cart, isLoading, isActive, activate, refreshCart } =
    useStoreCart();
  const [pending, setPending] = useState(false);

  const existingQty = useMemo(() => {
    const items = cart?.items ?? [];
    const hit = items.find((item: any) => {
      const pid =
        typeof item.product === "object" ? item.product?.id : item.product;
      const vid =
        typeof item.variant === "object"
          ? item.variant?.id
          : (item.variant ?? null);
      return (
        Number(pid) === productId &&
        Number(vid ?? 0) === Number(variantId ?? 0)
      );
    });
    return Number(hit?.quantity ?? 0);
  }, [cart?.items, productId, variantId]);

  const atLimit =
    !requireVariantSelection && (available <= 0 || existingQty >= available);

  const handleClick = async () => {
    if (requireVariantSelection) {
      toast.error(t("selectVariant"));
      return;
    }
    if (atLimit) return;

    setPending(true);
    try {
      // Ensure guest visitors have a server-verified cart + HttpOnly ace_cart_token cookie
      let bootstrappedCartId: number | null = cart?.id ? Number(cart.id) : null;
      if (!bootstrappedCartId) {
        const bootRes = await fetch("/api/cart/guest", {
          method: "POST",
          credentials: "include",
        });
        if (bootRes.ok) {
          const bootData = (await bootRes.json()) as { cartId?: number };
          if (bootData.cartId) {
            bootstrappedCartId = Number(bootData.cartId);
            try {
              window.localStorage.setItem("cart", String(bootstrappedCartId));
            } catch {}
          }
        }
      }

      const patchCartDirectly = async (targetCartId: number) => {
        const getRes = await fetch(`/api/carts/${targetCartId}?depth=0`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!getRes.ok) throw new Error("Failed to read cart");
        const currentCart = (await getRes.json()) as { items?: any[] };
        const items = Array.isArray(currentCart.items)
          ? currentCart.items.map((it: any) => ({
              product:
                typeof it.product === "object"
                  ? Number(it.product.id)
                  : Number(it.product),
              ...(it.variant
                ? {
                    variant:
                      typeof it.variant === "object"
                        ? Number(it.variant.id)
                        : Number(it.variant),
                  }
                : {}),
              quantity: Number(it.quantity ?? 1),
            }))
          : [];

        const matchIdx = items.findIndex(
          (it) =>
            it.product === productId &&
            Number(it.variant ?? 0) === Number(variantId ?? 0),
        );
        if (matchIdx >= 0) {
          items[matchIdx].quantity = Math.min(
            available,
            items[matchIdx].quantity + 1,
          );
        } else {
          items.push({
            product: productId,
            ...(variantId ? { variant: variantId } : {}),
            quantity: 1,
          });
        }

        const patchRes = await fetch(`/api/carts/${targetCartId}`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        });
        if (!patchRes.ok) throw new Error("Failed to update cart");
      };

      // If EcommerceProvider is already hydrated with this cart, use its addItem action;
      // otherwise write directly to the bootstrapped cart and lazily activate the provider.
      if (isActive && cart?.id) {
        try {
          await addItem({
            product: productId,
            variant: variantId ?? undefined,
          });
        } catch (pluginErr) {
          if (!bootstrappedCartId) throw pluginErr;
          await patchCartDirectly(bootstrappedCartId);
          await refreshCart();
        }
      } else if (bootstrappedCartId) {
        await patchCartDirectly(bootstrappedCartId);
        activate(true);
      } else {
        throw new Error("Could not initialize cart");
      }

      toast.success(t("addedToCart"));
      openCart();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not add item to cart",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      variant="primary"
      size="lg"
      disabled={isLoading || pending || atLimit}
      onClick={handleClick}
      eventName="add_to_cart"
      className={cn("w-full", className)}
    >
      <FiShoppingBag className="h-4 w-4" />
      <span>
        {available <= 0 && !requireVariantSelection
          ? t("outOfStock")
          : t("addToCart")}
      </span>
    </Button>
  );
}
