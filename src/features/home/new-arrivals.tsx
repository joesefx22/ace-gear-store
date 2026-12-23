"use client";

import useEmblaCarousel from "embla-carousel-react";
import { type ReactNode, useCallback } from "react";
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
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    direction: locale === "ar" ? "rtl" : "ltr",
    containScroll: "trimSnaps",
  });

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  if (!children.length) return null;

  return (
    <section className="layout-container py-16 md:py-20">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h2>
          <p className="mt-1.5 text-sm text-text-secondary sm:text-base">
            {subtitle}
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex" dir="ltr">
          <button
            type="button"
            onClick={locale === "ar" ? scrollNext : scrollPrev}
            aria-label="Previous"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-foreground"
          >
            <FiChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={locale === "ar" ? scrollPrev : scrollNext}
            aria-label="Next"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition hover:border-foreground"
          >
            <FiChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex gap-4">
          {children.map((card, i) => (
            <div
              key={i}
              className="min-w-0 flex-[0_0_72%] sm:flex-[0_0_42%] md:flex-[0_0_31%] lg:flex-[0_0_23.5%]"
            >
              {card}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
