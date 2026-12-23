import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { ReadonlyURLSearchParams } from "next/navigation";

import { SPORT_ACCENTS, type SportType, type SupportedLocale } from "@/lib/core/constants";
import { formatMoney, parseMinorUnits } from "@/lib/core/money";
import { publicEnv } from "@/lib/env/public";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function resolveMediaUrl(
  media: { url?: string | null } | null | undefined,
): string {
  if (!media?.url) return "";
  return media.url.startsWith("http")
    ? media.url
    : `${publicEnv.SERVER_URL}${media.url}`;
}

export function safeDecodeSlug(value: string): string {
  if (!value || !value.includes("%")) return value;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function getDecodedSlug(
  params: Promise<{ slug: string }>,
): Promise<string> {
  const { slug } = await params;
  return safeDecodeSlug(slug);
}

export function createUrl(
  pathname: string,
  params: ReadonlyURLSearchParams | URLSearchParams,
): string {
  const qs = params.toString();
  return `${pathname}${qs ? `?${qs}` : ""}`;
}

export function localePath(locale: SupportedLocale, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `/${locale}${normalized === "/" ? "" : normalized}`;
}

export function formatMinorPrice(
  minor: bigint | number | string,
  locale: SupportedLocale = "ar",
): string {
  return formatMoney(parseMinorUnits(minor), locale === "en" ? "en-US" : "ar-EG");
}

export function formatDate(
  date: string | Date,
  locale: SupportedLocale = "ar",
): string {
  return new Date(date).toLocaleDateString(locale === "en" ? "en-US" : "ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function extractRichTextText(richText: unknown): string {
  const root = (richText as { root?: { children?: unknown[] } })?.root;
  if (!root?.children) return "";
  const walk = (nodes: unknown[]): string => {
    let out = "";
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const n = node as { text?: unknown; children?: unknown[] };
      if (typeof n.text === "string") out += `${n.text} `;
      if (Array.isArray(n.children)) out += walk(n.children);
    }
    return out;
  };
  return walk(root.children).trim();
}

export function calculateAverageRating(
  reviews: ReadonlyArray<{ rating: number }>,
): number {
  if (!reviews.length) return 0;
  return reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length;
}

export function getSportAccent(sport?: string | null) {
  const key = (sport ?? "general").toLowerCase();
  if (key === "padel" || key.includes("بادل")) return SPORT_ACCENTS.padel;
  if (key === "tennis" || key.includes("تنس")) return SPORT_ACCENTS.tennis;
  if (key === "shoes" || key.includes("حذاء") || key.includes("أحذية")) {
    return SPORT_ACCENTS.shoes;
  }
  return SPORT_ACCENTS.general;
}

export async function postJson<TResponse>(
  path: string,
  body: Record<string, unknown>,
): Promise<TResponse> {
  const url = path.startsWith("/") ? path : `/api/${path}`;
  const res = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof json.message === "string" ? json.message : "Request failed");
  }
  return json as TResponse;
}

export function isSportType(value: string): value is SportType {
  return value === "padel" || value === "tennis" || value === "shoes" || value === "general";
}
