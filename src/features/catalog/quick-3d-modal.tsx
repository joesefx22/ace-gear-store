"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { FiBox, FiX } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";
import type { ProductCardDTO } from "@/lib/core/types";

import Price from "@/components/ui/price";
import AddToCart from "@/features/checkout/add-to-cart";
import { getSportAccent, localePath } from "@/lib/core/util";

const LazyGlbViewer = dynamic(
  () => import("@/features/catalog/product/glb-viewer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[380px] w-full items-center justify-center rounded-2xl bg-[#0c0f16]">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-accent-padel border-t-transparent" />
      </div>
    ),
  },
);

export function ProductCard3DTrigger({
  product,
  locale,
}: {
  product: ProductCardDTO;
  locale: SupportedLocale;
}) {
  const t3d = useTranslations("viewer3d");
  const tProduct = useTranslations("product");
  const [open, setOpen] = useState(false);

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

  if (!product.has3DModel || !product.glbModelUrl) return null;

  const accent = getSportAccent(product.sportType);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={t3d("quickPreview")}
        className="absolute bottom-2.5 start-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-accent-padel/60 bg-[#0a0d14]/85 px-2.5 py-1 text-[11px] font-bold text-accent-padel backdrop-blur-md transition hover:bg-accent-padel hover:text-[#07090e]"
      >
        <FiBox className="h-3.5 w-3.5" />
        <span>3D</span>
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-3xl border border-white/15 bg-[#0f131c] text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-base font-extrabold text-white sm:text-lg">
                  {t3d("quickPreview")}: {product.title}
                </h3>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {t3d("interactiveBadge")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            {/* 3D Canvas */}
            <div className="p-4 sm:p-5">
              <LazyGlbViewer
                url={product.glbModelUrl}
                accentHex={accent.hex}
                specs={product.specs}
                showHotspots
                compact
              />
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-[#0a0d14] px-6 py-4">
              <div>
                <Price
                  amountMinor={product.priceMinor}
                  locale={locale}
                  className="text-xl text-accent-primary"
                />
                <p className="text-xs text-emerald-400">
                  {product.available > 0
                    ? product.available < 5
                      ? tProduct("onlyLeft", { count: product.available })
                      : tProduct("inStock")
                    : tProduct("outOfStock")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href={localePath(locale, `/product/${product.slug}`)}
                  onClick={() => setOpen(false)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-white/15 px-5 text-xs font-bold text-white transition hover:border-white/40"
                >
                  {t3d("viewFullDetails")}
                </Link>
                {!product.enableVariants ? (
                  <div className="w-40">
                    <AddToCart
                      productId={product.id}
                      variantId={null}
                      available={product.available}
                      requireVariantSelection={false}
                      locale={locale}
                      className="h-11 text-xs"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
