"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { cn } from "@/lib/core/util";

type SourceNodeKey = "uae" | "usa" | "china" | "cairo";

type NodeMeta = {
  key: SourceNodeKey;
  title: string;
  desc: string;
  accent: string;
  transitAr: string;
  transitEn: string;
  tagAr: string;
  tagEn: string;
  isHub?: boolean;
};

export default function SourcesSection({
  locale,
  intro,
}: {
  locale: SupportedLocale;
  intro?: string | null;
}) {
  const t = useTranslations("home.sources");
  const [active, setActive] = useState<SourceNodeKey>("cairo");

  const nodes: NodeMeta[] = [
    {
      key: "uae",
      title: t("uae.country"),
      desc: t("uae.desc"),
      accent: "#00B8FF",
      transitAr: "3–5 أيام شحن جوي",
      transitEn: "3–5 Days Air Express",
      tagAr: "مخازن الخليج الإقليمية",
      tagEn: "Regional Gulf Hubs",
    },
    {
      key: "usa",
      title: t("usa.country"),
      desc: t("usa.desc"),
      accent: "#00B8FF",
      transitAr: "7–10 أيام شحن مباشر",
      transitEn: "7–10 Days Direct Air",
      tagAr: "إصدارات التنس الحصرية",
      tagEn: "Exclusive US Tour Gear",
    },
    {
      key: "china",
      title: t("china.country"),
      desc: t("china.desc"),
      accent: "#FF5A26",
      transitAr: "10–14 يوماً مع فحص المصنع",
      transitEn: "10–14 Days Factory QC",
      tagAr: "مراكز تصنيع الكربون",
      tagEn: "Carbon Manufacturing Hubs",
    },
    {
      key: "cairo",
      title: t("cairo.title"),
      desc: t("cairo.desc"),
      accent: "#FF6A38",
      transitAr: "فحص فني شامل + تسليم سريع",
      transitEn: "Full QC + Egypt-Wide Delivery",
      tagAr: "مركز فحص وتجميع القاهرة",
      tagEn: "Cairo Inspection Hub",
      isHub: true,
    },
  ];

  const activeNode = nodes.find((n) => n.key === active) ?? nodes[3];

  // Calibrated to public/images/sourcing/world-map.webp (1000 x 562.5 viewBox)
  const pts = {
    usa: { x: 225, y: 228 },
    cairo: { x: 552, y: 256 },
    dubai: { x: 622, y: 274 },
    china: { x: 774, y: 248 },
  };

  const routePaths = {
    usa: `M ${pts.usa.x} ${pts.usa.y} Q 390 105 ${pts.cairo.x} ${pts.cairo.y}`,
    china: `M ${pts.china.x} ${pts.china.y} Q 670 132 ${pts.cairo.x} ${pts.cairo.y}`,
    uae: `M ${pts.dubai.x} ${pts.dubai.y} Q 590 220 ${pts.cairo.x} ${pts.cairo.y}`,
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

        {/* Interactive World Map Canvas */}
        <div
          dir="ltr"
          className="relative mx-auto mb-10 aspect-[16/9] w-full max-w-5xl overflow-hidden rounded-3xl border border-white/12 bg-[#080B12] shadow-2xl"
        >
          {/* Geographically Accurate World Map Backdrop */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/sourcing/world-map.webp"
            alt={t("title")}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-95 select-none"
          />

          {/* Edge Vignette */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 88% 88% at 50% 50%, transparent 52%, rgba(7,9,13,0.82) 100%)",
            }}
          />

          {/* Interactive SVG Corridors + Moving Glowing Pulses */}
          <svg
            viewBox="0 0 1000 562.5"
            className="absolute inset-0 h-full w-full"
            fill="none"
            role="img"
            aria-label={t("title")}
          >
            <defs>
              <linearGradient id="aceArcCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00B8FF" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#00F0FF" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="aceArcOrange" x1="100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#FF5A26" stopOpacity="1" />
                <stop offset="100%" stopColor="#FFB020" stopOpacity="0.95" />
              </linearGradient>
              <filter id="aceMapGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              <path id="pathUsa" d={routePaths.usa} />
              <path id="pathChina" d={routePaths.china} />
              <path id="pathUae" d={routePaths.uae} />
            </defs>

            {/* USA -> Cairo Corridor */}
            <path
              d={routePaths.usa}
              stroke="#00B8FF"
              strokeWidth={active === "usa" ? 4.5 : 1.5}
              opacity={active === "usa" || active === "cairo" ? 0.3 : 0.1}
              className="transition-all duration-300"
            />
            <path
              d={routePaths.usa}
              stroke="url(#aceArcCyan)"
              strokeWidth={active === "usa" ? 3.5 : 2.2}
              className="ace-sourcing-arc transition-opacity duration-300"
              opacity={active === "usa" || active === "cairo" ? 1 : 0.25}
            />
            <circle
              r={active === "usa" ? 5.5 : 4}
              fill="#00F0FF"
              filter="url(#aceMapGlow)"
              opacity={active === "usa" || active === "cairo" ? 1 : 0.35}
            >
              <animateMotion dur="4.2s" repeatCount="indefinite" rotate="auto">
                <mpath href="#pathUsa" />
              </animateMotion>
            </circle>

            {/* China -> Cairo Corridor */}
            <path
              d={routePaths.china}
              stroke="#FF5A26"
              strokeWidth={active === "china" ? 4.5 : 1.5}
              opacity={active === "china" || active === "cairo" ? 0.3 : 0.1}
              className="transition-all duration-300"
            />
            <path
              d={routePaths.china}
              stroke="url(#aceArcOrange)"
              strokeWidth={active === "china" ? 3.5 : 2.2}
              className="ace-sourcing-arc transition-opacity duration-300"
              opacity={active === "china" || active === "cairo" ? 1 : 0.25}
            />
            <circle
              r={active === "china" ? 5.5 : 4}
              fill="#FF7A4D"
              filter="url(#aceMapGlow)"
              opacity={active === "china" || active === "cairo" ? 1 : 0.35}
            >
              <animateMotion dur="3.8s" repeatCount="indefinite" rotate="auto">
                <mpath href="#pathChina" />
              </animateMotion>
            </circle>

            {/* Dubai (UAE) -> Cairo Corridor */}
            <path
              d={routePaths.uae}
              stroke="#00B8FF"
              strokeWidth={active === "uae" ? 4 : 1.5}
              opacity={active === "uae" || active === "cairo" ? 0.35 : 0.12}
              className="transition-all duration-300"
            />
            <path
              d={routePaths.uae}
              stroke="url(#aceArcCyan)"
              strokeWidth={active === "uae" ? 3.5 : 2.2}
              className="ace-sourcing-arc transition-opacity duration-300"
              opacity={active === "uae" || active === "cairo" ? 1 : 0.25}
            />
            <circle
              r={active === "uae" ? 5 : 3.5}
              fill="#00E5FF"
              filter="url(#aceMapGlow)"
              opacity={active === "uae" || active === "cairo" ? 1 : 0.35}
            >
              <animateMotion dur="2.6s" repeatCount="indefinite" rotate="auto">
                <mpath href="#pathUae" />
              </animateMotion>
            </circle>

            {/* USA Interactive Pin */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => setActive("usa")}
              onClick={() => setActive("usa")}
            >
              <circle cx={pts.usa.x} cy={pts.usa.y} r="18" fill="#00B8FF" opacity="0.18">
                <animate attributeName="r" values="10;22;10" dur="3s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.35;0.05;0.35" dur="3s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={pts.usa.x}
                cy={pts.usa.y}
                r={active === "usa" ? 8 : 6}
                fill="#00B8FF"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                filter="url(#aceMapGlow)"
              />
              <rect
                x={pts.usa.x - 62}
                y={pts.usa.y + 18}
                width="124"
                height="26"
                rx="8"
                fill="#0A101C"
                fillOpacity="0.92"
                stroke="#00B8FF"
                strokeWidth={active === "usa" ? 1.8 : 1}
              />
              <text
                x={pts.usa.x}
                y={pts.usa.y + 35}
                textAnchor="middle"
                fill="#F7F7F5"
                fontSize="11.5"
                fontWeight="700"
              >
                {locale === "ar" ? "الولايات المتحدة" : "UNITED STATES"}
              </text>
            </g>

            {/* China Interactive Pin */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => setActive("china")}
              onClick={() => setActive("china")}
            >
              <circle cx={pts.china.x} cy={pts.china.y} r="18" fill="#FF5A26" opacity="0.2">
                <animate attributeName="r" values="10;22;10" dur="2.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.35;0.05;0.35" dur="2.8s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={pts.china.x}
                cy={pts.china.y}
                r={active === "china" ? 8 : 6}
                fill="#FF5A26"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                filter="url(#aceMapGlow)"
              />
              <rect
                x={pts.china.x - 44}
                y={pts.china.y + 18}
                width="88"
                height="26"
                rx="8"
                fill="#0A101C"
                fillOpacity="0.92"
                stroke="#FF5A26"
                strokeWidth={active === "china" ? 1.8 : 1}
              />
              <text
                x={pts.china.x}
                y={pts.china.y + 35}
                textAnchor="middle"
                fill="#F7F7F5"
                fontSize="11.5"
                fontWeight="700"
              >
                {locale === "ar" ? "الصين" : "CHINA"}
              </text>
            </g>

            {/* Dubai (UAE) Interactive Pin */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => setActive("uae")}
              onClick={() => setActive("uae")}
            >
              <circle cx={pts.dubai.x} cy={pts.dubai.y} r="15" fill="#00B8FF" opacity="0.22">
                <animate attributeName="r" values="8;18;8" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.4;0.06;0.4" dur="2.4s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={pts.dubai.x}
                cy={pts.dubai.y}
                r={active === "uae" ? 7.5 : 5.5}
                fill="#00B8FF"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                filter="url(#aceMapGlow)"
              />
              <rect
                x={pts.dubai.x - 6}
                y={pts.dubai.y + 18}
                width="116"
                height="26"
                rx="8"
                fill="#0A101C"
                fillOpacity="0.92"
                stroke="#00B8FF"
                strokeWidth={active === "uae" ? 1.8 : 1}
              />
              <text
                x={pts.dubai.x + 52}
                y={pts.dubai.y + 35}
                textAnchor="middle"
                fill="#F7F7F5"
                fontSize="11.5"
                fontWeight="700"
              >
                {locale === "ar" ? "دبي • الإمارات" : "DUBAI • UAE"}
              </text>
            </g>

            {/* Cairo Hub Interactive Pin */}
            <g
              className="cursor-pointer"
              onMouseEnter={() => setActive("cairo")}
              onClick={() => setActive("cairo")}
            >
              <circle cx={pts.cairo.x} cy={pts.cairo.y} r="24" fill="#FF6A38" opacity="0.2">
                <animate attributeName="r" values="12;30;12" dur="2.2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.45;0.04;0.45" dur="2.2s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={pts.cairo.x}
                cy={pts.cairo.y}
                r="9"
                fill="#FF6A38"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                filter="url(#aceMapGlow)"
              />
              <line
                x1={pts.cairo.x}
                y1={pts.cairo.y - 10}
                x2={pts.cairo.x - 28}
                y2={pts.cairo.y - 44}
                stroke="#FF6A38"
                strokeWidth="1.4"
                opacity="0.9"
              />
              <rect
                x={pts.cairo.x - 134}
                y={pts.cairo.y - 72}
                width="168"
                height="30"
                rx="9"
                fill="#0D1320"
                fillOpacity="0.95"
                stroke="#FF6A38"
                strokeWidth="1.6"
              />
              <text
                x={pts.cairo.x - 50}
                y={pts.cairo.y - 53}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="11.5"
                fontWeight="800"
              >
                CAIRO • ACE GEAR HUB
              </text>
            </g>
          </svg>

          {/* Live Selected Corridor HUD Strip (bottom-left overlay on map) */}
          <div
            dir={locale === "ar" ? "rtl" : "ltr"}
            className="pointer-events-none absolute bottom-3 start-3 z-10 hidden max-w-sm rounded-2xl border border-white/15 bg-[#0a0f1a]/88 px-4 py-3 backdrop-blur-md sm:block"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-white">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: activeNode.accent,
                  boxShadow: `0 0 10px ${activeNode.accent}`,
                }}
              />
              <span>{activeNode.title}</span>
              <span className="text-white/40">•</span>
              <span style={{ color: activeNode.accent }}>
                {locale === "ar" ? activeNode.transitAr : activeNode.transitEn}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-white/70">
              {activeNode.desc}
            </p>
          </div>
        </div>

        {/* 4 Interactive Glass Sourcing Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {nodes.map((node) => {
            const isSelected = active === node.key;
            return (
              <button
                key={node.key}
                type="button"
                onMouseEnter={() => setActive(node.key)}
                onClick={() => setActive(node.key)}
                className={cn(
                  "flex flex-col gap-2 rounded-2xl border p-5 text-start transition-all duration-300",
                  node.isHub
                    ? isSelected
                      ? "border-amber-400 bg-gradient-to-br from-amber-500/20 to-[#0e1320] shadow-[0_0_28px_rgba(245,158,11,0.28)]"
                      : "border-amber-500/45 bg-gradient-to-br from-amber-500/10 to-[#0e1320]"
                    : isSelected
                      ? "border-accent-padel bg-[#111b2e] shadow-[0_0_24px_rgba(0,184,255,0.2)] -translate-y-0.5"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-white">{node.title}</h3>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: node.accent,
                      boxShadow: isSelected ? `0 0 10px ${node.accent}` : "none",
                    }}
                  />
                </div>
                <span
                  className="text-[11px] font-bold"
                  style={{ color: node.accent }}
                >
                  {locale === "ar" ? node.transitAr : node.transitEn}
                </span>
                <p className="text-xs leading-relaxed text-white/70">{node.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
