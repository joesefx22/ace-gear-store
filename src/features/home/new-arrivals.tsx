"use client";

import { type ReactNode, useRef } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

export default function NewArrivalsCarousel({
  locale,
  title,
  subtitle,
  children,
}: {
  locale: SupportedLocale;
  title: string;
  subtitle: string;
  children: ReactNode[];
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  const slide = (dir: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.72));
    const isRtl = locale === "ar";
    const delta = dir === "next" ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  if (!children.length) return null;

  return (
    <section className="layout-container py-16 md:py-20">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-text-secondary sm:text-base">{subtitle}</p>
        </div>

        <div className="hidden items-center gap-2 sm:flex" dir="ltr">
          <button
            type="button"
            onClick={() => slide(locale === "ar" ? "next" : "prev")}
            aria-label="Previous"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-foreground"
          >
            <FiChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => slide(locale === "ar" ? "prev" : "next")}
            aria-label="Next"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-foreground"
          >
            <FiChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div ref={trackRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 no-scrollbar">
        {children.map((card, i) => (
          <div
            key={i}
            className="min-w-0 shrink-0 snap-start basis-[74%] sm:basis-[44%] md:basis-[31.5%] lg:basis-[23.8%]"
          >
            {card}
          </div>
        ))}
      </div>
    </section>
  );
}
