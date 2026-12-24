"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { cn } from "@/lib/core/util";

export type AuthKineticState = "idle" | "typing" | "password_secure" | "submitting";

export default function AuthKineticStage({
  state,
  mode,
  locale,
  onToggleMode,
}: {
  state: AuthKineticState;
  mode: "login" | "register";
  locale: SupportedLocale;
  onToggleMode: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<AuthKineticState>(state);
  const modeRef = useRef(mode);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 480;
      height = rect.height || 580;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let mouseX = 0;
    let mouseY = 0;
    let smoothX = 0;
    let smoothY = 0;
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / (rect.width || 1) - 0.5) * 2;
      mouseY = ((e.clientY - rect.top) / (rect.height || 1) - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMove, { passive: true });

    const particles = Array.from({ length: 22 }, (_, i) => ({
      angle: (i / 22) * Math.PI * 2,
      radius: 110 + (i % 4) * 32,
      speed: (i % 2 === 0 ? 1 : -1) * (0.004 + (i % 3) * 0.0018),
      size: 1.4 + (i % 3) * 0.7,
    }));

    let t = 0;
    let frameId = 0;

    const draw = () => {
      frameId = requestAnimationFrame(draw);
      const curState = stateRef.current;
      const speedMult = prefersReduced
        ? 0.08
        : curState === "submitting"
          ? 3.4
          : curState === "typing"
            ? 2.0
            : curState === "password_secure"
              ? 0.45
              : 1.0;

      t += 0.015 * speedMult;
      smoothX += (mouseX - smoothX) * 0.07;
      smoothY += (mouseY - smoothY) * 0.07;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5 + smoothX * 10;
      const cy = height * 0.5 + smoothY * 8;
      const r = Math.min(width, height) * 0.38;

      const primary =
        curState === "password_secure"
          ? "#FF6A38"
          : modeRef.current === "register"
            ? "#10B981"
            : "#00B8FF";

      // Animated Radar Sweep Cone over the Hologram
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.85);
      const sweep = ctx.createRadialGradient(0, 0, 8, 0, 0, r * 1.05);
      sweep.addColorStop(0, `${primary}28`);
      sweep.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sweep;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 1.05, -0.32, 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Reactive Shield Ring (closes solid orange when typing password!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-t * 0.55);
      ctx.strokeStyle = primary;
      ctx.lineWidth = curState === "password_secure" ? 2.6 : 1.4;
      ctx.setLineDash(curState === "password_secure" ? [] : [42, 24, 14, 24]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Orbiting Micro-Particles
      for (const p of particles) {
        p.angle += p.speed * speedMult;
        const px = cx + Math.cos(p.angle) * (p.radius * (r / 170));
        const py = cy + Math.sin(p.angle) * (p.radius * 0.62 * (r / 170));
        ctx.fillStyle = `${primary}cc`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    draw();
    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  const isRegister = mode === "register";
  const encryptionLabel =
    state === "password_secure"
      ? "SHIELD LOCKED"
      : state === "submitting"
        ? "VERIFYING..."
        : state === "typing"
          ? "SYNCING INPUT"
          : "ACTIVE";

  return (
    <div
      ref={hostRef}
      className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#07090D] p-7 text-white sm:p-9"
    >
      {/* Hybrid High-Res Hologram Artwork Crossfade (Login <-> Register) */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className={cn(
            "absolute inset-0 transition-all duration-700 ease-out",
            !isRegister ? "scale-100 opacity-95" : "scale-95 opacity-0",
          )}
        >
          <Image
            src="/images/auth/login-hologram.webp"
            alt="Ace Gear Login Hologram"
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-center"
          />
        </div>

        <div
          className={cn(
            "absolute inset-0 transition-all duration-700 ease-out",
            isRegister ? "scale-100 opacity-95" : "scale-105 opacity-0",
          )}
        >
          <Image
            src="/images/auth/register-hologram.webp"
            alt="Ace Gear Register Hologram"
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-center"
          />
        </div>

        {/* Top & Bottom Contrast Vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(7,9,13,0.78) 0%, rgba(7,9,13,0.12) 38%, rgba(7,9,13,0.16) 62%, rgba(7,9,13,0.88) 100%)",
          }}
        />
      </div>

      {/* Live 60fps Canvas Orbital Ring & Radar Layer */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Top HUD Telemetry — Isolated dir="ltr" so ticks & numbers NEVER invert in Arabic! */}
      <div dir="ltr" className="relative z-10 flex items-start justify-between">
        <div className="space-y-1.5 text-left">
          <div className="ace-glass-hud inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] font-bold tracking-wide text-white">
            <span className="text-accent-padel">AUTH KINETIC STAGE</span>
            <span className="text-white/40">{"//"}</span>
            <span>{isRegister ? "NEW PLAYER ID" : "SECURE ACCESS"}</span>
          </div>
          <div className="num-tabular space-y-0.5 pl-1 text-[10px] font-medium text-white/65">
            <div>
              ENCRYPTION:{" "}
              <span
                className={cn(
                  "font-bold",
                  state === "password_secure"
                    ? "text-accent-primary"
                    : "text-emerald-400",
                )}
              >
                {encryptionLabel}
              </span>
            </div>
            <div>DEVICE ID VERIFIED ✓</div>
            <div>60 FPS RENDER</div>
          </div>
        </div>
      </div>

      {/* Floating Telemetry Badges */}
      <div dir="ltr" className="pointer-events-none relative z-10 my-auto h-40">
        <span className="ace-glass-hud num-tabular absolute right-1 top-2 rounded-md px-2.5 py-1 text-[10px] font-bold tracking-wider text-white/85">
          {isRegister ? "GEAR PROFILE READY" : "BALANCE LOCK"}
        </span>
        <span className="ace-glass-hud num-tabular absolute bottom-2 left-1 rounded-md px-2.5 py-1 text-[10px] font-bold tracking-wider text-accent-padel">
          ACE GEAR NETWORK
        </span>
      </div>

      {/* Bottom Interactive Mode Switch Callout (triggers smooth sliding transition!) */}
      <div
        dir={locale === "ar" ? "rtl" : "ltr"}
        className="relative z-10 space-y-3 rounded-2xl border border-white/12 bg-[#0a0e17]/80 p-5 backdrop-blur-md"
      >
        <h2 className="text-lg font-extrabold text-white">
          {isRegister
            ? locale === "ar"
              ? "لديك حساب بالفعل؟"
              : "Already part of Ace Gear?"
            : locale === "ar"
              ? "جديد في Ace Gear؟"
              : "New to Ace Gear?"}
        </h2>
        <p className="text-xs leading-relaxed text-white/70">
          {isRegister
            ? locale === "ar"
              ? "سجّل دخولك لمتابعة طلباتك وطلبات بيع معداتك والمرتجعات."
              : "Sign back in to track orders, C2B sell requests, and returns."
            : locale === "ar"
              ? "أنشئ حسابك في ثوانٍ للاستفادة من تتبع الطلبات وبيع معداتك بأمان."
              : "Create your player profile to track orders and sell your gear privately."}
        </p>
        <button
          type="button"
          onClick={onToggleMode}
          className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-white/25 bg-white/8 text-xs font-bold text-white transition hover:border-accent-primary hover:bg-accent-primary"
        >
          {isRegister
            ? locale === "ar"
              ? "الانتقال لتسجيل الدخول"
              : "Switch to Sign In"
            : locale === "ar"
              ? "إنشاء حساب جديد"
              : "Create Free Account"}
        </button>
      </div>
    </div>
  );
}
