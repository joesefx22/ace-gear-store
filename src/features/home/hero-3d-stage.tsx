"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { cn } from "@/lib/core/util";

const LazyGlbViewer = dynamic(
  () => import("@/features/catalog/product/glb-viewer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[440px] w-full items-center justify-center rounded-3xl border border-white/10 bg-[#0c0f16] sm:h-[500px]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-accent-padel border-t-transparent" />
      </div>
    ),
  },
);

type HeroGearMode = "padel" | "tennis" | "shoes";

const GEAR_TELEMETRY: Record<
  HeroGearMode,
  {
    accentHex: string;
    chips: Array<{ title: string; subtitle: string; pos: string }>;
  }
> = {
  padel: {
    accentHex: "#00B8FF",
    chips: [
      { title: "12K", subtitle: "CARBON", pos: "top-6 start-4" },
      { title: "365g", subtitle: "WEIGHT", pos: "top-10 end-4" },
      { title: "DIAMOND", subtitle: "SHAPE", pos: "bottom-24 start-4" },
      { title: "EVA PRO", subtitle: "CORE", pos: "bottom-20 end-4" },
    ],
  },
  tennis: {
    accentHex: "#FF5A26",
    chips: [
      { title: "305g", subtitle: "UNSTRUNG", pos: "top-6 start-4" },
      { title: "98 in²", subtitle: "HEAD SIZE", pos: "top-10 end-4" },
      { title: "16x19", subtitle: "PATTERN", pos: "bottom-24 start-4" },
      { title: "PRO TOUR", subtitle: "BALANCE", pos: "bottom-20 end-4" },
    ],
  },
  shoes: {
    accentHex: "#10B981",
    chips: [
      { title: "HERRINGBONE", subtitle: "OUTSOLE", pos: "top-6 start-4" },
      { title: "360°", subtitle: "LATERAL LOCK", pos: "top-10 end-4" },
      { title: "PRO FOAM", subtitle: "CUSHION", pos: "bottom-24 start-4" },
      { title: "ALL COURT", subtitle: "TRACTION", pos: "bottom-20 end-4" },
    ],
  },
};

export default function Hero3DStage({
  locale: _locale,
  models,
}: {
  locale: SupportedLocale;
  models: { padel: string; tennis: string; shoes: string };
}) {
  const tNav = useTranslations("nav");
  const [mode, setMode] = useState<HeroGearMode>("padel");
  const current = GEAR_TELEMETRY[mode];
  const activeUrl = models[mode];

  return (
    <div className="relative flex flex-col gap-4">
      <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#0c0f16] shadow-2xl">
        <div
          className="pointer-events-none absolute -inset-10 opacity-35 blur-3xl transition-colors duration-500"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${current.accentHex} 0%, transparent 65%)`,
          }}
          aria-hidden="true"
        />

        <LazyGlbViewer
          url={activeUrl}
          accentHex={current.accentHex}
          showHotspots={false}
          compact={false}
          className="h-[430px] border-none bg-transparent sm:h-[500px]"
        />

        <div className="pointer-events-none absolute inset-0 hidden sm:block">
          {current.chips.map((chip, idx) => (
            <div
              key={`${mode}-${chip.title}`}
              className={cn(
                "ace-float-chip ace-glass-hud absolute rounded-xl px-3.5 py-2 text-center shadow-lg",
                chip.pos,
              )}
              style={{ animationDelay: `${idx * 0.6}s` }}
            >
              <div className="num-tabular text-xs font-extrabold tracking-wide text-white">
                {chip.title}
              </div>
              <div
                className="num-tabular text-[10px] font-bold tracking-widest"
                style={{ color: current.accentHex }}
              >
                {chip.subtitle}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {(
          [
            { key: "padel" as const, label: tNav("padel"), dot: "#00B8FF" },
            { key: "tennis" as const, label: tNav("tennis"), dot: "#FF5A26" },
            { key: "shoes" as const, label: tNav("shoes"), dot: "#10B981" },
          ] as const
        ).map((pill) => {
          const active = mode === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setMode(pill.key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-5 py-2 text-xs font-bold transition-all",
                active
                  ? "border-white/40 bg-white/12 text-white shadow-lg"
                  : "border-white/10 bg-white/5 text-white/65 hover:border-white/25 hover:text-white",
              )}
              style={
                active
                  ? { borderColor: pill.dot, boxShadow: `0 0 18px ${pill.dot}44` }
                  : undefined
              }
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pill.dot }} />
              <span>{pill.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
