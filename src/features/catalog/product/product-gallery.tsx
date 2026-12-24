"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FiBox, FiChevronLeft, FiChevronRight } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";
import type { MediaAssetDTO, ProductSpecsDTO } from "@/lib/core/types";

import { cn } from "@/lib/core/util";

const LazyGlbViewer = dynamic(
  () => import("@/features/catalog/product/glb-viewer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[450px] w-full items-center justify-center rounded-2xl bg-[#0c0f16] sm:h-[540px]">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-accent-padel border-t-transparent" />
      </div>
    ),
  },
);

export default function ProductGallery({
  gallery,
  title,
  glbModelUrl,
  accentHex,
  specs,
  locale,
}: {
  gallery: Array<{ media: MediaAssetDTO; isPrimary: boolean }>;
  title: string;
  glbModelUrl?: string | null;
  accentHex?: string;
  specs?: ProductSpecsDTO | null;
  locale: SupportedLocale;
}) {
  const t = useTranslations("product");
  const initialIndex = Math.max(
    0,
    gallery.findIndex((g) => g.isPrimary),
  );
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [show3D, setShow3D] = useState(false);

  const count = gallery.length;
  const activeItem = gallery[activeIndex] ?? gallery[0];

  const goPrev = () => setActiveIndex((i) => (i - 1 + count) % count);
  const goNext = () => setActiveIndex((i) => (i + 1) % count);

  return (
    <div className="flex flex-col gap-4">
      {show3D && glbModelUrl ? (
        <div className="relative">
          <LazyGlbViewer
            url={glbModelUrl}
            accentHex={accentHex}
            specs={specs}
            showHotspots
          />
          <button
            type="button"
            onClick={() => setShow3D(false)}
            className="absolute end-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-accent-primary"
          >
            {t("hide3d")}
          </button>
        </div>
      ) : (
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border bg-surface-studio">
          {activeItem?.media.url ? (
            <Image
              src={activeItem.media.url}
              alt={activeItem.media.alt || title}
              fill
              priority
              sizes="(min-width: 1024px) 52vw, 100vw"
              quality={85}
              className="object-cover"
            />
          ) : null}

          {glbModelUrl ? (
            <button
              type="button"
              onClick={() => setShow3D(true)}
              className="absolute start-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-accent-padel/50 bg-[#0a0d14]/90 px-4 py-2 text-xs font-bold text-accent-padel shadow-lg backdrop-blur transition hover:bg-accent-padel hover:text-[#07090e]"
            >
              <FiBox className="h-4 w-4" />
              <span>{t("view3d")}</span>
            </button>
          ) : null}

          {count > 1 ? (
            <div
              dir="ltr"
              className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between"
            >
              <button
                type="button"
                onClick={locale === "ar" ? goNext : goPrev}
                aria-label={t("previousImage")}
                className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white/90 text-[#0d0e11] shadow-sm backdrop-blur transition hover:bg-white"
              >
                <FiChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={locale === "ar" ? goPrev : goNext}
                aria-label={t("nextImage")}
                className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white/90 text-[#0d0e11] shadow-sm backdrop-blur transition hover:bg-white"
              >
                <FiChevronRight className="h-5 w-5" />
              </button>
            </div>
          ) : null}
        </div>
      )}

      {count > 1 ? (
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {gallery.map((item, idx) => (
            <button
              key={item.media.id}
              type="button"
              onClick={() => {
                setShow3D(false);
                setActiveIndex(idx);
              }}
              className={cn(
                "relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-surface-studio transition",
                !show3D && idx === activeIndex
                  ? "border-accent-primary"
                  : "border-border opacity-75 hover:opacity-100",
              )}
            >
              <Image
                src={item.media.url}
                alt={item.media.alt || title}
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
