"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FiSearch, FiX } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import Price from "@/components/ui/price";
import { localePath } from "@/lib/core/util";

type SearchHit = {
  id: number;
  slug: string;
  title: string;
  brandName: string | null;
  priceMinor: string;
  image: { url: string; alt: string } | null;
};

export default function Search({ locale }: { locale: SupportedLocale }) {
  const t = useTranslations("general");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return;
    }

    setOpen(true);
    setLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}`,
          { signal: controller.signal },
        );
        if (res.ok) {
          const data = (await res.json()) as { docs?: SearchHit[] };
          setResults(data.docs ?? []);
        } else {
          setResults([]);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") setResults([]);
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locale]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [results]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || !results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = prev < results.length - 1 ? prev + 1 : 0;
        itemRefs.current[next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = prev > 0 ? prev - 1 : results.length - 1;
        itemRefs.current[next]?.scrollIntoView({ block: "nearest" });
        return next;
      });
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      itemRefs.current[activeIndex]?.click();
    }
  };

  const clear = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative w-full">
      <div className="relative">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => query.trim().length >= 2 && setOpen(true)}
          placeholder={t("search")}
          aria-label={t("search")}
          aria-expanded={open}
          role="combobox"
          aria-controls="ace-search-results"
          className="h-10 w-full rounded-xl border border-border bg-surface px-3.5 pe-9 text-sm text-foreground outline-none transition placeholder:text-text-muted focus:border-accent-primary"
        />
        <div className="absolute inset-y-0 end-2.5 flex items-center">
          {query ? (
            <button
              type="button"
              onClick={clear}
              aria-label={t("clear")}
              className="text-text-muted hover:text-foreground"
            >
              <FiX className="h-4 w-4" />
            </button>
          ) : (
            <FiSearch className="h-4 w-4 text-text-muted" />
          )}
        </div>
      </div>

      {open ? (
        <div
          id="ace-search-results"
          role="listbox"
          className="absolute inset-x-0 z-50 mt-2 overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
        >
          <div className="border-b border-border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            {t("products")}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="p-5 text-center text-sm text-text-muted">
                {t("loading")}
              </div>
            ) : results.length > 0 ? (
              results.map((hit, idx) => (
                <Link
                  key={hit.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  role="option"
                  aria-selected={idx === activeIndex}
                  href={localePath(locale, `/product/${hit.slug}`)}
                  onClick={clear}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 transition-colors ${
                    idx === activeIndex ? "bg-surface-2" : "hover:bg-surface-2"
                  }`}
                >
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-studio">
                    {hit.image?.url ? (
                      <Image
                        src={hit.image.url}
                        alt={hit.image.alt || hit.title}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    {hit.brandName ? (
                      <div className="text-[11px] font-medium uppercase text-text-muted">
                        {hit.brandName}
                      </div>
                    ) : null}
                    <div className="truncate text-sm font-medium text-foreground">
                      {hit.title}
                    </div>
                  </div>
                  <Price
                    amountMinor={hit.priceMinor}
                    locale={locale}
                    className="shrink-0 text-xs text-accent-primary"
                  />
                </Link>
              ))
            ) : (
              <div className="p-5 text-center text-sm text-text-secondary">
                {t("noMatch")}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
