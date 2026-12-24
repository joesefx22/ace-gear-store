"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { cn } from "@/lib/core/util";

type SourceNodeKey = "uae" | "usa" | "china" | "cairo";

export default function SourcesSection({
  locale,
  intro,
}: {
  locale: SupportedLocale;
  intro?: string | null;
}) {
  const t = useTranslations("home.sources");
  const [active, setActive] = useState<SourceNodeKey>("cairo");

  const nodes: Array<{
    key: SourceNodeKey;
    title: string;
    desc: string;
    accent: string;
    isHub?: boolean;
  }> = [
    { key: "uae", title: t("uae.country"), desc: t("uae.desc"), accent: "#00B8FF" },
    { key: "usa", title: t("usa.country"), desc: t("usa.desc"), accent: "#00B8FF" },
    { key: "china", title: t("china.country"), desc: t("china.desc"), accent: "#FF5A26" },
    { key: "cairo", title: t("cairo.title"), desc: t("cairo.desc"), accent: "#FF6A38", isHub: true },
  ];

  // Exact coordinates calibrated directly against public/images/sourcing/world-map.webp (1000 x 562.5)
  const pts = {
    usa: { x: 235, y: 235 },
    cairo: { x: 548, y: 256 },
    dubai: { x: 620, y: 274 },
    china: { x: 770, y: 252 },
  };

  return (
    <section className="relative overflow-hidden border-y border-white/10 bg-[#07090D] py-16 text-white md:py-24">
      <div className="layout-container relative z-10">
        <div className="mb-10 text-center">
          <span className="inline-flex items-center rounded-full border border-accent-padel/40 bg-accent-padel/10 px-4 py-1 text-xs font-bold text-accent-padel">
            {t("badge")}
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
            {intro || t("subtitle")}
          </p>
        </div>

        {/* Real Geographically Accurate Dark World Map + Animated Supply Corridor Overlay */}
        <div
          dir="ltr"
          className="relative mx-auto mb-10 aspect-[16/9] w-full max-w-5xl overflow-hidden rounded-3xl border border-white/12 bg-[#080B12] shadow-2xl"
        >
          <Image
            src="/images/sourcing/world-map.webp"
            alt={t("title")}
            fill
            sizes="(min-width: 1024px) 1024px, 100vw"
            quality={88}
            className="object-cover object-center opacity-95"
          />

          {/* Subtle radial vignette blending map edges into card */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 85% 85% at 50% 50%, transparent 55%, rgba(7,9,13,0.75) 100%)",
            }}
          />

          {/* Pinpoint-Calibrated Animated Flight Corridors & Non-Overlapping Nodes */}
          <svg
            viewBox="0 0 1000 562.5"
            className="absolute inset-0 h-full w-full"
            fill="none"
            role="img"
            aria-label={t("title")}
          >
            <defs>
              <linearGradient id="corridorCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00B8FF" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#00F0FF" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="corridorOrange" x1="100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#FF5A26" stopOpacity="1" />
                <stop offset="100%" stopColor="#FFB020" stopOpacity="0.9" />
              </linearGradient>
              <filter id="nodeGlow">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* USA -> Cairo Corridor */}
            <path
              d={`M ${pts.usa.x} ${pts.usa.y} Q 390 120 ${pts.cairo.x} ${pts.cairo.y}`}
              stroke="#00B8FF"
              strokeWidth={active === "usa" ? 2.5 : 1.2}
              opacity={active === "usa" || active === "cairo" ? 0.35 : 0.14}
            />
            <path
              d={`M ${pts.usa.x} ${pts.usa.y} Q 390 120 ${pts.cairo.x} ${pts.cairo.y}`}
              stroke="url(#corridorCyan)"
              strokeWidth={active === "usa" ? 3.5 : 2.3}
              className="ace-sourcing-arc"
              opacity={active === "usa" || active === "cairo" ? 1 : 0.4}
            />

            {/* China -> Cairo Corridor */}
            <path
              d={`M ${pts.china.x} ${pts.china.y} Q 665 148 ${pts.cairo.x} ${pts.cairo.y}`}
              stroke="#FF5A26"
              strokeWidth={active === "china" ? 2.5 : 1.2}
              opacity={active === "china" || active === "cairo" ? 0.35 : 0.14}
            />
            <path
              d={`M ${pts.china.x} ${pts.china.y} Q 665 148 ${pts.cairo.x} ${pts.cairo.y}`}
              stroke="url(#corridorOrange)"
              strokeWidth={active === "china" ? 3.5 : 2.3}
              className="ace-sourcing-arc"
              opacity={active === "china" || active === "cairo" ? 1 : 0.4}
            />

            {/* Dubai (UAE) -> Cairo Corridor */}
            <path
              d={`M ${pts.dubai.x} ${pts.dubai.y} Q 588 228 ${pts.cairo.x} ${pts.cairo.y}`}
              stroke="url(#corridorCyan)"
              strokeWidth={active === "uae" ? 3.5 : 2.2}
              className="ace-sourcing-arc"
              opacity={active === "uae" || active === "cairo" ? 1 : 0.45}
            />

            {/* USA Node */}
            <g className="cursor-pointer" onClick={() => setActive("usa")}>
              <circle cx={pts.usa.x} cy={pts.usa.y} r="15" fill="#00B8FF" opacity="0.22" />
              <circle cx={pts.usa.x} cy={pts.usa.y} r="6" fill="#00B8FF" filter="url(#nodeGlow)" />
              <rect x={pts.usa.x - 56} y={pts.usa.y + 16} width="112" height="24" rx="8" fill="#0A101C" fillOpacity="0.88" stroke="#00B8FF" strokeOpacity="0.55" />
              <text x={pts.usa.x} y={pts.usa.y + 32} textAnchor="middle" fill="#F7F7F5" fontSize="11" fontWeight="700">
                {locale === "ar" ? "الولايات المتحدة" : "UNITED STATES"}
              </text>
            </g>

            {/* China Node */}
            <g className="cursor-pointer" onClick={() => setActive("china")}>
              <circle cx={pts.china.x} cy={pts.china.y} r="15" fill="#FF5A26" opacity="0.24" />
              <circle cx={pts.china.x} cy={pts.china.y} r="6" fill="#FF5A26" filter="url(#nodeGlow)" />
              <rect x={pts.china.x - 42} y={pts.china.y + 16} width="84" height="24" rx="8" fill="#0A101C" fillOpacity="0.88" stroke="#FF5A26" strokeOpacity="0.6" />
              <text x={pts.china.x} y={pts.china.y + 32} textAnchor="middle" fill="#F7F7F5" fontSize="11" fontWeight="700">
                {locale === "ar" ? "الصين" : "CHINA"}
              </text>
            </g>

            {/* Dubai (UAE) Node — Positioned cleanly below-right of Cairo so ZERO text overlap */}
            <g className="cursor-pointer" onClick={() => setActive("uae")}>
              <circle cx={pts.dubai.x} cy={pts.dubai.y} r="13" fill="#00B8FF" opacity="0.24" />
              <circle cx={pts.dubai.x} cy={pts.dubai.y} r="5.5" fill="#00B8FF" filter="url(#nodeGlow)" />
              <rect x={pts.dubai.x - 10} y={pts.dubai.y + 16} width="114" height="24" rx="8" fill="#0A101C" fillOpacity="0.88" stroke="#00B8FF" strokeOpacity="0.55" />
              <text x={pts.dubai.x + 47} y={pts.dubai.y + 32} textAnchor="middle" fill="#F7F7F5" fontSize="11" fontWeight="700">
                {locale === "ar" ? "دبي • الإمارات" : "DUBAI • UAE"}
              </text>
            </g>

            {/* Cairo Hub Node — Label floats cleanly above-left over the Mediterranean */}
            <g className="cursor-pointer" onClick={() => setActive("cairo")}>
              <circle cx={pts.cairo.x} cy={pts.cairo.y} r="22" fill="#FF6A38" opacity="0.2" />
              <circle cx={pts.cairo.x} cy={pts.cairo.y} r="8.5" fill="#FF6A38" stroke="#FFFFFF" strokeWidth="2" filter="url(#nodeGlow)" />
              <line x1={pts.cairo.x} y1={pts.cairo.y - 10} x2={pts.cairo.x - 28} y2={pts.cairo.y - 42} stroke="#FF6A38" strokeWidth="1.2" opacity="0.8" />
              <rect x={pts.cairo.x - 132} y={pts.cairo.y - 68} width="164" height="28" rx="9" fill="#0D1320" fillOpacity="0.94" stroke="#FF6A38" strokeOpacity="0.85" />
              <text x={pts.cairo.x - 50} y={pts.cairo.y - 50} textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="800">
                CAIRO • ACE GEAR HUB
              </text>
            </g>
          </svg>
        </div>

        {/* 4 Interactive Glass Sourcing Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {nodes.map((node) => {
            const isSelected = active === node.key;
            return (
              <button
                key={node.key}
                type="button"
                onClick={() => setActive(node.key)}
                className={cn(
                  "flex flex-col gap-2 rounded-2xl border p-5 text-start transition-all",
                  node.isHub
                    ? "border-amber-500/60 bg-gradient-to-br from-amber-500/15 to-[#0e1320] shadow-[0_0_24px_rgba(245,158,11,0.18)]"
                    : isSelected
                      ? "border-accent-padel bg-[#11192a]"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-white">{node.title}</h3>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: node.accent }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-white/70">{node.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
