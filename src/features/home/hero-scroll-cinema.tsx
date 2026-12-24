"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiArrowDown, FiArrowRight, FiChevronRight } from "react-icons/fi";

import type { SupportedLocale } from "@/lib/core/constants";

import HeroSearch from "@/features/home/hero-search";
import { cn, localePath } from "@/lib/core/util";
import { publicEnv } from "@/lib/env/public";

type ActId = 0 | 1 | 2 | 3 | 4;

type CinemaAct = {
  id: ActId;
  key: string;
  label: string;
  eyebrow: string;
  titleTop: string;
  titleAccent: string;
  subtitle: string;
  accentHex: string;
  glowBg: string;
  image: string;
  start: number;
  end: number;
  ctaLabel: string;
  ctaHref: string;
  specs: Array<{ value: string; label: string }>;
};

const HERO_ACTS: CinemaAct[] = [
  {
    id: 0,
    key: "arrival",
    label: "01 Arrival",
    eyebrow: "PRO COURT EQUIPMENT",
    titleTop: "ENGINEERED",
    titleAccent: "FOR THE COURT.",
    subtitle:
      "Tour-grade padel rackets, precision tennis frames, and court footwear built for decisive play.",
    accentHex: "#00B8FF",
    glowBg:
      "radial-gradient(circle at 72% 45%, rgba(0,184,255,0.22) 0%, rgba(255,90,38,0.12) 45%, transparent 70%)",
    image: "/images/hero/act-1-padel.webp",
    start: 0.0,
    end: 0.18,
    ctaLabel: "Shop Now",
    ctaHref: "/categories",
    specs: [
      { value: "12K", label: "CARBON WEAVE" },
      { value: "365g", label: "PRO BALANCE" },
      { value: "38mm", label: "TOUR PROFILE" },
    ],
  },
  {
    id: 1,
    key: "padel",
    label: "02 Padel",
    eyebrow: "ACT 02 // PADEL ANATOMY",
    titleTop: "CARBON LAYERS.",
    titleAccent: "PURE POWER.",
    subtitle:
      "Exploded multi-density EVA Pro core wrapped in raw 12K carbon faces for explosive sweet-spot energy transfer.",
    accentHex: "#00B8FF",
    glowBg:
      "radial-gradient(circle at 55% 48%, rgba(0,184,255,0.26) 0%, transparent 68%)",
    image: "/images/hero/act-2-exploded.webp",
    start: 0.18,
    end: 0.38,
    ctaLabel: "Explore Padel",
    ctaHref: "/padel",
    specs: [
      { value: "12K CARBON", label: "OUTER FACE" },
      { value: "EVA PRO", label: "INNER CORE" },
      { value: "DIAMOND", label: "HIGH BALANCE" },
    ],
  },
  {
    id: 2,
    key: "tennis",
    label: "03 Tennis",
    eyebrow: "ACT 03 // KINETIC SHIFT",
    titleTop: "SPIN & CONTROL",
    titleAccent: "AT IMPACT.",
    subtitle:
      "Aerodynamic tour tennis frames tuned for whip-fast swing speed, crisp string bite, and baseline stability.",
    accentHex: "#FF5A26",
    glowBg:
      "radial-gradient(circle at 65% 48%, rgba(255,90,38,0.28) 0%, transparent 68%)",
    image: "/images/hero/act-3-tennis.webp",
    start: 0.38,
    end: 0.58,
    ctaLabel: "Explore Tennis",
    ctaHref: "/tennis",
    specs: [
      { value: "305g", label: "TOUR UNSTRUNG" },
      { value: "98 in²", label: "PRECISION HEAD" },
      { value: "16×19", label: "OPEN SPIN PATTERN" },
    ],
  },
  {
    id: 3,
    key: "shoes",
    label: "04 Footwork",
    eyebrow: "ACT 04 // COURT FOOTWORK",
    titleTop: "LOCKED GRIP.",
    titleAccent: "ZERO SLIP.",
    subtitle:
      "Herringbone traction outsoles and 360° lateral lockdown engineered for hard slides and split-step bursts.",
    accentHex: "#10B981",
    glowBg:
      "radial-gradient(circle at 66% 52%, rgba(16,185,129,0.28) 0%, transparent 68%)",
    image: "/images/hero/act-4-shoes.webp",
    start: 0.58,
    end: 0.78,
    ctaLabel: "Explore Court Shoes",
    ctaHref: "/shoes",
    specs: [
      { value: "HERRINGBONE", label: "COURT OUTSOLE" },
      { value: "360° LOCK", label: "LATERAL CAGE" },
      { value: "PRO FOAM", label: "HEEL CUSHION" },
    ],
  },
  {
    id: 4,
    key: "arsenal",
    label: "05 Arsenal",
    eyebrow: "ACT 05 // THE COMPLETE ARSENAL",
    titleTop: "ONE COURT.",
    titleAccent: "EVERY WEAPON.",
    subtitle:
      "Padel, tennis, and court footwear curated side by side — step into the full store or sell your pro gear.",
    accentHex: "#FF5A26",
    glowBg:
      "radial-gradient(circle at 50% 48%, rgba(0,184,255,0.16) 0%, rgba(255,90,38,0.16) 45%, rgba(16,185,129,0.14) 75%, transparent 90%)",
    image: "/images/hero/act-5-trio.webp",
    start: 0.78,
    end: 1.0,
    ctaLabel: "Browse Full Store",
    ctaHref: "/categories",
    specs: [
      { value: "PADEL", label: "RACKETS & BAGS" },
      { value: "TENNIS", label: "TOUR FRAMES" },
      { value: "FOOTWEAR", label: "ALL-COURT SHOES" },
    ],
  },
];

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

export default function HeroScrollCinema({
  locale,
  videoUrl,
  framesBaseUrl,
  framesCount,
}: {
  locale: SupportedLocale;
  videoUrl?: string;
  framesBaseUrl?: string;
  framesCount?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const loadedFramesRef = useRef<Array<HTMLImageElement | null>>([]);
  const progressRef = useRef(0);
  const smoothProgressRef = useRef(0);

  const [progress, setProgress] = useState(0);
  const [framesReady, setFramesReady] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [autoDetectedVideo, setAutoDetectedVideo] = useState<string | null>(null);

  const resolvedFramesBase = framesBaseUrl || publicEnv.HERO_FRAMES_BASE_URL;
  const resolvedFramesCount = framesCount ?? publicEnv.HERO_FRAMES_COUNT;
  const configuredVideoUrl = videoUrl || publicEnv.HERO_VIDEO_URL;
  const resolvedVideoUrl = configuredVideoUrl || autoDetectedVideo;
  const useFrameSequence = Boolean(resolvedFramesBase && resolvedFramesCount > 0);
  const useDirectVideo = !useFrameSequence && Boolean(resolvedVideoUrl);

  // Silently detect public/hero-cinema/hero.mp4 on client without causing SSR mismatch
  useEffect(() => {
    if (useFrameSequence || configuredVideoUrl) return;
    let active = true;
    fetch("/hero-cinema/hero.mp4", { method: "HEAD" })
      .then((res) => {
        if (active && res.ok) setAutoDetectedVideo("/hero-cinema/hero.mp4");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [useFrameSequence, configuredVideoUrl]);

  // Mode A: Progressive WebP Frame Sequence Loader (60fps Canvas scrubbing)
  useEffect(() => {
    if (!useFrameSequence || !resolvedFramesBase || resolvedFramesCount <= 0) {
      return;
    }
    let cancelled = false;
    const imgs: Array<HTMLImageElement | null> = new Array(
      resolvedFramesCount,
    ).fill(null);
    loadedFramesRef.current = imgs;

    const loadFrame = (index: number) => {
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      const num = String(index + 1).padStart(3, "0");
      img.src = `${resolvedFramesBase}/frame-${num}.webp`;
      img.onload = () => {
        if (cancelled) return;
        imgs[index] = img;
        if (index === 0) setFramesReady(true);
      };
    };

    loadFrame(0);
    let cursor = 1;
    const timer = window.setInterval(() => {
      if (cancelled || cursor >= resolvedFramesCount) {
        window.clearInterval(timer);
        return;
      }
      for (let b = 0; b < 4 && cursor < resolvedFramesCount; b++) {
        loadFrame(cursor++);
      }
    }, 55);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [useFrameSequence, resolvedFramesBase, resolvedFramesCount]);

  // Sticky Scroll Progress Tracker + Smooth Video/Canvas Scrubbing Loop
  useEffect(() => {
    const updateRawProgress = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const scrolled = clamp(-rect.top / scrollable, 0, 1);
      progressRef.current = scrolled;
    };

    updateRawProgress();
    window.addEventListener("scroll", updateRawProgress, { passive: true });
    window.addEventListener("resize", updateRawProgress, { passive: true });

    let rafId = 0;
    let lastPaintedFrame = -1;
    let lastStateEmit = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const target = progressRef.current;
      smoothProgressRef.current += (target - smoothProgressRef.current) * 0.14;
      const p = smoothProgressRef.current;

      if (now - lastStateEmit > 16) {
        lastStateEmit = now;
        setProgress((prev) => (Math.abs(prev - p) > 0.001 ? p : prev));
      }

      // Mode A: Paint scrubbed WebP frame on canvas
      if (
        useFrameSequence &&
        canvasRef.current &&
        loadedFramesRef.current.length > 0
      ) {
        const frameIdx = Math.min(
          resolvedFramesCount - 1,
          Math.floor(p * resolvedFramesCount),
        );
        if (frameIdx !== lastPaintedFrame) {
          let img = loadedFramesRef.current[frameIdx];
          if (!img) {
            for (let k = frameIdx - 1; k >= 0; k--) {
              if (loadedFramesRef.current[k]) {
                img = loadedFramesRef.current[k];
                break;
              }
            }
          }
          if (img) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              const cw = canvas.clientWidth || 1280;
              const ch = canvas.clientHeight || 720;
              const dpr = Math.min(window.devicePixelRatio || 1, 2);
              if (
                canvas.width !== Math.round(cw * dpr) ||
                canvas.height !== Math.round(ch * dpr)
              ) {
                canvas.width = Math.round(cw * dpr);
                canvas.height = Math.round(ch * dpr);
              }
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              const scale = Math.max(
                cw / img.naturalWidth,
                ch / img.naturalHeight,
              );
              const dw = img.naturalWidth * scale;
              const dh = img.naturalHeight * scale;
              ctx.clearRect(0, 0, cw, ch);
              ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
              lastPaintedFrame = frameIdx;
            }
          }
        }
      }

      // Mode B: Scrub MP4 video smoothly with scroll position
      if (
        useDirectVideo &&
        videoRef.current &&
        videoRef.current.readyState >= 2 &&
        videoRef.current.duration > 0
      ) {
        const desired = p * videoRef.current.duration;
        if (Math.abs(videoRef.current.currentTime - desired) > 0.025) {
          videoRef.current.currentTime = desired;
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", updateRawProgress);
      window.removeEventListener("resize", updateRawProgress);
    };
  }, [useFrameSequence, resolvedFramesCount, useDirectVideo]);

  const activeAct = useMemo<CinemaAct>(() => {
    return (
      HERO_ACTS.find((a) => progress >= a.start && progress < a.end) ??
      HERO_ACTS[HERO_ACTS.length - 1]
    );
  }, [progress]);

  const jumpToAct = useCallback((act: CinemaAct) => {
    const el = containerRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetProgress = act.id === 0 ? 0 : act.start + 0.04;
    window.scrollTo({
      top: top + scrollable * targetProgress,
      behavior: "smooth",
    });
  }, []);

  const skipToStore = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const bottom = el.getBoundingClientRect().bottom + window.scrollY - 68;
    window.scrollTo({ top: bottom, behavior: "smooth" });
  }, []);

  const getKeyframeStyle = (act: CinemaAct) => {
    const span = act.end - act.start;
    const fade = 0.055;
    let op = 0;
    if (act.id === 0 && progress < act.end + fade) {
      op =
        progress <= act.end - fade
          ? 1
          : clamp(1 - (progress - (act.end - fade)) / (fade * 2));
    } else if (act.id === 4 && progress >= act.start - fade) {
      op =
        progress >= act.start + fade
          ? 1
          : clamp((progress - (act.start - fade)) / (fade * 2));
    } else if (progress >= act.start - fade && progress <= act.end + fade) {
      const fadeIn = clamp((progress - (act.start - fade)) / (fade * 2));
      const fadeOut = clamp(1 - (progress - (act.end - fade)) / (fade * 2));
      op = Math.min(fadeIn, fadeOut);
    }

    const localP = clamp((progress - act.start) / Math.max(0.01, span), 0, 1);
    const scale = 1.0 + localP * 0.065;
    const translateY = (0.5 - localP) * 10;

    return {
      opacity: op,
      transform: `scale(${scale.toFixed(4)}) translate3d(0, ${translateY.toFixed(1)}px, 0)`,
    };
  };

  return (
    <section
      ref={containerRef}
      dir="ltr"
      aria-label="Ace Gear Pro Equipment Showcase"
      className="relative w-full bg-[#07090D] text-[#F7F7F5]"
      style={{ height: "480vh" }}
    >
      {/* PINNED FULL-VIEWPORT STICKY STAGE: stays locked until scroll finishes 100% */}
      <div
        className="flex w-full flex-col justify-between overflow-hidden bg-[#07090D]"
        style={{
          position: "sticky",
          top: 0,
          height: "100dvh",
          minHeight: "620px",
        }}
      >
        {/* LAYER 1: VISUAL CINEMA (Canvas Frames OR Scrubbed MP4 OR 5 Studio Keyframes) */}
        <div className="pointer-events-none absolute inset-0">
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{ background: activeAct.glowBg }}
          />

          {useFrameSequence ? (
            <canvas
              ref={canvasRef}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
                framesReady ? "opacity-100" : "opacity-0",
              )}
            />
          ) : null}

          {useDirectVideo && resolvedVideoUrl ? (
            <video
              ref={videoRef}
              src={resolvedVideoUrl}
              muted
              playsInline
              preload="auto"
              onLoadedData={() => setVideoReady(true)}
              onError={() => setVideoReady(false)}
              className={cn(
                "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
                videoReady ? "opacity-100" : "opacity-0",
              )}
            />
          ) : null}

          {/* Instant High-Res Studio Keyframe Cinema (active until video/frames are loaded) */}
          {(!useFrameSequence || !framesReady) &&
          (!useDirectVideo || !videoReady) ? (
            <div className="absolute inset-0">
              {HERO_ACTS.map((act) => {
                const st = getKeyframeStyle(act);
                return (
                  <div
                    key={act.key}
                    className="absolute inset-0 will-change-transform"
                    style={{
                      opacity: st.opacity,
                      transform: st.transform,
                    }}
                  >
                    <Image
                      src={act.image}
                      alt={act.titleTop}
                      fill
                      priority={act.id === 0}
                      sizes="100vw"
                      quality={88}
                      className="object-cover object-center"
                    />
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Editorial contrast vignette for crisp English UI */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(7,9,13,0.90) 0%, rgba(7,9,13,0.62) 38%, rgba(7,9,13,0.12) 68%, rgba(7,9,13,0.42) 100%)",
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-36"
            style={{
              background:
                "linear-gradient(to top, #07090D 0%, rgba(7,9,13,0.55) 55%, transparent 100%)",
            }}
          />
        </div>

        {/* LAYER 2: TOP CHAPTER BADGE + SKIP BUTTON */}
        <div className="layout-container relative z-20 flex items-center justify-between pt-20 sm:pt-22">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/12 bg-[#0E131D]/80 px-3.5 py-1.5 text-[11px] font-bold tracking-widest text-white/85 backdrop-blur-md">
            <span
              className="h-2 w-2 rounded-full transition-colors duration-300"
              style={{
                backgroundColor: activeAct.accentHex,
                boxShadow: `0 0 10px ${activeAct.accentHex}`,
              }}
            />
            <span className="num-tabular uppercase">{activeAct.eyebrow}</span>
          </div>

          <button
            type="button"
            onClick={skipToStore}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0E131D]/75 px-3.5 py-1.5 text-[11px] font-semibold text-white/80 backdrop-blur-md transition hover:border-white/40 hover:text-white"
          >
            <span>Skip to Store</span>
            <FiArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* LAYER 3: INTERACTIVE ACT CONTENT */}
        <div className="layout-container relative z-20 my-auto grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="flex flex-col items-start gap-5 lg:col-span-6">
            <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-6xl">
              <span className="block">{activeAct.titleTop}</span>
              <span
                className="mt-1 block bg-clip-text text-transparent transition-all duration-500"
                style={{
                  backgroundImage: `linear-gradient(90deg, #FFFFFF 0%, ${activeAct.accentHex} 100%)`,
                }}
              >
                {activeAct.titleAccent}
              </span>
            </h1>

            <p className="max-w-lg text-sm leading-relaxed text-[#A1A7B5] sm:text-base">
              {activeAct.subtitle}
            </p>

            {activeAct.id === 0 ? (
              <div className="flex w-full flex-col gap-4 pt-1">
                <HeroSearch locale={locale} />
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={localePath(locale, "/categories")}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-accent-primary px-7 text-sm font-bold text-white shadow-[0_0_26px_rgba(255,90,38,0.42)] transition hover:bg-accent-primary-hover"
                  >
                    <span>Shop Now</span>
                    <FiArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href={localePath(locale, "/sell")}
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 bg-[#0E131D]/70 px-7 text-sm font-semibold text-white backdrop-blur transition hover:border-white/50 hover:bg-white/10"
                  >
                    Sell Your Gear
                  </Link>
                </div>
              </div>
            ) : activeAct.id === 4 ? (
              <div className="flex flex-col gap-4 pt-1">
                <div className="flex flex-wrap gap-2.5">
                  {[
                    { label: "Padel", href: "/padel", color: "#00B8FF" },
                    { label: "Tennis", href: "/tennis", color: "#FF5A26" },
                    { label: "Court Shoes", href: "/shoes", color: "#10B981" },
                  ].map((dept) => (
                    <Link
                      key={dept.href}
                      href={localePath(locale, dept.href)}
                      className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#0E131D]/85 px-5 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:scale-[1.03]"
                      style={{ borderColor: `${dept.color}66` }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: dept.color }}
                      />
                      <span>{dept.label}</span>
                      <FiChevronRight className="h-3.5 w-3.5 opacity-70" />
                    </Link>
                  ))}
                </div>
                <div>
                  <Link
                    href={localePath(locale, activeAct.ctaHref)}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-accent-primary px-8 text-sm font-bold text-white shadow-[0_0_26px_rgba(255,90,38,0.4)] transition hover:bg-accent-primary-hover"
                  >
                    <span>{activeAct.ctaLabel}</span>
                    <FiArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-5 pt-1">
                <div className="grid grid-cols-3 gap-2.5 sm:max-w-md">
                  {activeAct.specs.map((sp) => (
                    <div
                      key={sp.label}
                      className="ace-glass-hud rounded-xl px-3 py-2.5 text-start"
                    >
                      <div
                        className="num-tabular text-xs font-extrabold sm:text-sm"
                        style={{ color: activeAct.accentHex }}
                      >
                        {sp.value}
                      </div>
                      <div className="num-tabular mt-0.5 text-[10px] font-semibold tracking-wider text-white/65">
                        {sp.label}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <Link
                    href={localePath(locale, activeAct.ctaHref)}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl px-7 text-sm font-bold text-[#07090D] transition hover:brightness-110"
                    style={{
                      backgroundColor: activeAct.accentHex,
                      boxShadow: `0 0 26px ${activeAct.accentHex}55`,
                    }}
                  >
                    <span>{activeAct.ctaLabel}</span>
                    <FiArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* LAYER 4: BOTTOM CHAPTER STEPPER & SCROLL PROGRESS */}
        <div className="layout-container relative z-20 pb-6 sm:pb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/10 bg-[#0E131D]/80 p-1.5 backdrop-blur-md">
              {HERO_ACTS.map((act) => {
                const isActive = activeAct.id === act.id;
                return (
                  <button
                    key={act.key}
                    type="button"
                    onClick={() => jumpToAct(act)}
                    className={cn(
                      "num-tabular rounded-full px-3 py-1 text-[11px] font-bold transition",
                      isActive
                        ? "bg-white text-[#07090D]"
                        : "text-white/65 hover:text-white",
                    )}
                  >
                    {act.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-3 text-[11px] font-semibold text-white/65 sm:flex">
              <span>Scroll to explore gear</span>
              <div className="h-1 w-28 overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full transition-colors duration-300"
                  style={{
                    width: `${Math.round(progress * 100)}%`,
                    backgroundColor: activeAct.accentHex,
                  }}
                />
              </div>
              <span className="num-tabular w-9 text-end text-white/85">
                {Math.round(progress * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
