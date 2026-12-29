"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { FiEye, FiEyeOff, FiLock, FiMail, FiUser } from "react-icons/fi";
import { toast } from "sonner";

import type { SupportedLocale } from "@/lib/core/constants";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import AuthKineticStage, {
  type AuthKineticState,
} from "@/features/auth/auth-kinetic-stage";
import { cn, localePath } from "@/lib/core/util";
import { notifyAuthChanged } from "@/lib/providers/ecommerce";

function setVisualAuthCookie(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `ace_auth=1; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${secure}`;
}

export default function AuthShell({
  mode: initialMode,
  locale,
}: {
  mode: "login" | "register";
  locale: SupportedLocale;
}) {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();

  // Drives the classic dual-panel sliding transition without full page reload
  const [activeMode, setActiveMode] = useState<"login" | "register">(initialMode);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);

  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [kineticState, setKineticState] = useState<AuthKineticState>("idle");

  useEffect(() => {
    setActiveMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const errCode = searchParams.get("error");
    if (!errCode) return;
    const known = [
      "google_denied",
      "invalid_state",
      "token_exchange_failed",
      "email_not_verified",
    ];
    const key = known.includes(errCode) ? errCode : "default";
    toast.error(t(`oauthErrors.${key}` as any));
  }, [searchParams, t]);

  const switchMode = useCallback(
    (next: "login" | "register") => {
      setActiveMode(next);
      setKineticState("idle");
      if (typeof window !== "undefined") {
        const nextUrl = localePath(
          locale,
          next === "login" ? "/login" : "/register",
        );
        window.history.replaceState(null, "", nextUrl);
      }
    },
    [locale],
  );

  const submitAuth = async (
    targetMode: "login" | "register",
    e: React.FormEvent,
  ) => {
    e.preventDefault();
    setLoading(true);
    setKineticState("submitting");

    try {
      const endpoint =
        targetMode === "register" ? "/api/auth/register" : "/api/users/login";
      const payloadBody =
        targetMode === "register"
          ? { name: regName, email: regEmail, password: regPassword }
          : { email: loginEmail, password: loginPassword };

      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.errors?.[0]?.message || data?.message || "Authentication failed",
        );
      }

      setVisualAuthCookie();

      try {
        const storedCartId = window.localStorage.getItem("cart");
        if (storedCartId && /^\d+$/.test(storedCartId)) {
          const mergeRes = await fetch("/api/cart/merge", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ guestCartId: Number(storedCartId) }),
          });
          if (mergeRes.ok) {
            const merged = (await mergeRes.json()) as { cartId?: number | null };
            if (merged.cartId) {
              window.localStorage.setItem("cart", String(merged.cartId));
            } else {
              window.localStorage.removeItem("cart");
            }
          }
        }
      } catch {}

      notifyAuthChanged();

      const isAdmin =
        Array.isArray(data?.user?.roles) && data.user.roles.includes("admin");
      router.push(isAdmin ? "/admin" : localePath(locale, "/account/orders"));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
      setLoading(false);
      setKineticState("idle");
    }
  };

  const isRegister = activeMode === "register";
  const formDir = locale === "ar" ? "rtl" : "ltr";

  return (
    <div className="layout-container flex min-h-[84vh] items-center justify-center py-10 md:py-14">
      {/*
        Classic Double-Slider Auth Container:
        - Outer track uses dir="ltr" so translateX(0% <-> 100%) is identical in AR & EN.
        - Both Sign In and Sign Up panels stay mounted and glide horizontally while
          the holographic overlay slides smoothly across the card!
      */}
      <div
        dir="ltr"
        className="relative w-full max-w-5xl overflow-hidden rounded-3xl border border-white/12 bg-[#0d111a] text-white shadow-2xl md:min-h-[640px]"
      >
        <div className="relative grid w-full md:min-h-[640px] md:grid-cols-2">
          {/* SIGN IN PANEL (Slides smoothly between right & center) */}
          <div
            dir={formDir}
            className={cn(
              "relative z-10 flex flex-col justify-center p-7 transition-all duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] sm:p-10 lg:p-12 md:col-start-2 md:row-start-1",
              !isRegister
                ? "pointer-events-auto opacity-100 md:translate-x-0"
                : "hidden md:flex md:pointer-events-none md:opacity-0 md:-translate-x-16",
            )}
          >
            <div dir="ltr" className="mb-2 flex items-center gap-2 text-sm font-extrabold tracking-tight text-white">
              <span>
                ACE GEAR<span className="text-accent-primary">.</span>
              </span>
              <span className="text-[11px] font-medium text-white/45">STORE</span>
            </div>

            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
              {t("loginTitle")}
            </h1>
            <p className="mt-1.5 text-sm text-white/65">{t("loginSubtitle")}</p>

            {/* Quick Mode Pill Switcher (works on mobile & desktop) */}
            <div className="mt-5 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="rounded-lg bg-accent-primary py-2 text-white shadow transition"
              >
                {t("loginBtn")}
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="rounded-lg py-2 text-white/60 transition hover:text-white"
              >
                {t("registerBtn")}
              </button>
            </div>

            <form
              onSubmit={(e) => submitAuth("login", e)}
              className="mt-6 space-y-4"
            >
              <div>
                <Label htmlFor="login-email" className="text-white/85">
                  {t("email")}
                </Label>
                <div className="relative">
                  <FiMail className="pointer-events-none absolute start-3.5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <Input
                    id="login-email"
                    type="email"
                    dir="ltr"
                    required
                    value={loginEmail}
                    onFocus={() => setKineticState("typing")}
                    onBlur={() => setKineticState("idle")}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="user@example.com"
                    className="border-white/12 bg-white/[0.04] ps-10 text-white placeholder:text-white/35 focus:border-accent-padel"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="login-password" className="text-white/85">
                  {t("password")}
                </Label>
                <div className="relative">
                  <FiLock className="pointer-events-none absolute start-3.5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <Input
                    id="login-password"
                    type={showLoginPass ? "text" : "password"}
                    dir="ltr"
                    required
                    minLength={6}
                    value={loginPassword}
                    onFocus={() =>
                      setKineticState(
                        showLoginPass ? "typing" : "password_secure",
                      )
                    }
                    onBlur={() => setKineticState("idle")}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    autoComplete="current-password"
                    className="border-white/12 bg-white/[0.04] pe-10 ps-10 text-white focus:border-accent-primary"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showLoginPass;
                      setShowLoginPass(next);
                      setKineticState(next ? "typing" : "password_secure");
                    }}
                    className="absolute end-3 top-1/2 mt-1 -translate-y-1/2 text-white/50 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showLoginPass ? (
                      <FiEyeOff className="h-4 w-4" />
                    ) : (
                      <FiEye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full shadow-[0_0_24px_rgba(255,90,38,0.35)]"
              >
                {loading ? "..." : t("loginBtn")}
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-white/45">
              <span className="h-px flex-1 bg-white/10" />
              <span>{t("or")}</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <a
              href={`/api/auth/google?locale=${locale}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
            >
              <FcGoogle className="h-5 w-5" />
              <span>{t("googleBtn")}</span>
            </a>

            <p className="mt-6 text-center text-sm text-white/60">
              {t("needAccount")}{" "}
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="font-bold text-accent-primary hover:underline"
              >
                {t("registerBtn")}
              </button>
            </p>
          </div>

          {/* SIGN UP PANEL (Slides smoothly between left & center) */}
          <div
            dir={formDir}
            className={cn(
              "relative z-10 flex flex-col justify-center p-7 transition-all duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] sm:p-10 lg:p-12 md:col-start-1 md:row-start-1",
              isRegister
                ? "pointer-events-auto opacity-100 md:translate-x-0"
                : "hidden md:flex md:pointer-events-none md:opacity-0 md:translate-x-16",
            )}
          >
            <div dir="ltr" className="mb-2 flex items-center gap-2 text-sm font-extrabold tracking-tight text-white">
              <span>
                ACE GEAR<span className="text-accent-primary">.</span>
              </span>
              <span className="text-[11px] font-medium text-white/45">STORE</span>
            </div>

            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
              {t("registerTitle")}
            </h1>
            <p className="mt-1.5 text-sm text-white/65">{t("registerSubtitle")}</p>

            {/* Quick Mode Pill Switcher */}
            <div className="mt-5 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="rounded-lg py-2 text-white/60 transition hover:text-white"
              >
                {t("loginBtn")}
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className="rounded-lg bg-accent-primary py-2 text-white shadow transition"
              >
                {t("registerBtn")}
              </button>
            </div>

            <form
              onSubmit={(e) => submitAuth("register", e)}
              className="mt-6 space-y-4"
            >
              <div>
                <Label htmlFor="reg-name" className="text-white/85">
                  {t("fullName")}
                </Label>
                <div className="relative">
                  <FiUser className="pointer-events-none absolute start-3.5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <Input
                    id="reg-name"
                    required
                    minLength={2}
                    value={regName}
                    onFocus={() => setKineticState("typing")}
                    onBlur={() => setKineticState("idle")}
                    onChange={(e) => setRegName(e.target.value)}
                    autoComplete="name"
                    className="border-white/12 bg-white/[0.04] ps-10 text-white placeholder:text-white/35 focus:border-emerald-400"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="reg-email" className="text-white/85">
                  {t("email")}
                </Label>
                <div className="relative">
                  <FiMail className="pointer-events-none absolute start-3.5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <Input
                    id="reg-email"
                    type="email"
                    dir="ltr"
                    required
                    value={regEmail}
                    onFocus={() => setKineticState("typing")}
                    onBlur={() => setKineticState("idle")}
                    onChange={(e) => setRegEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="player@example.com"
                    className="border-white/12 bg-white/[0.04] ps-10 text-white placeholder:text-white/35 focus:border-emerald-400"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="reg-password" className="text-white/85">
                  {t("password")}
                </Label>
                <div className="relative">
                  <FiLock className="pointer-events-none absolute start-3.5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <Input
                    id="reg-password"
                    type={showRegPass ? "text" : "password"}
                    dir="ltr"
                    required
                    minLength={8}
                    value={regPassword}
                    onFocus={() =>
                      setKineticState(showRegPass ? "typing" : "password_secure")
                    }
                    onBlur={() => setKineticState("idle")}
                    onChange={(e) => setRegPassword(e.target.value)}
                    autoComplete="new-password"
                    className="border-white/12 bg-white/[0.04] pe-10 ps-10 text-white focus:border-accent-primary"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showRegPass;
                      setShowRegPass(next);
                      setKineticState(next ? "typing" : "password_secure");
                    }}
                    className="absolute end-3 top-1/2 mt-1 -translate-y-1/2 text-white/50 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showRegPass ? (
                      <FiEyeOff className="h-4 w-4" />
                    ) : (
                      <FiEye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full shadow-[0_0_24px_rgba(255,90,38,0.35)]"
              >
                {loading ? "..." : t("registerBtn")}
              </Button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-white/45">
              <span className="h-px flex-1 bg-white/10" />
              <span>{t("or")}</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <a
              href={`/api/auth/google?locale=${locale}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10"
            >
              <FcGoogle className="h-5 w-5" />
              <span>{t("googleBtn")}</span>
            </a>

            <p className="mt-6 text-center text-sm text-white/60">
              {t("haveAccount")}{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="font-bold text-accent-primary hover:underline"
              >
                {t("loginBtn")}
              </button>
            </p>
          </div>
        </div>

        {/* SLIDING HOLOGRAPHIC OVERLAY PANEL (Classic Double-Slider with 700ms glide) */}
        <div
          className={cn(
            "pointer-events-auto absolute inset-y-0 left-0 z-20 hidden w-1/2 overflow-hidden border-white/10 transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)] md:block",
            isRegister
              ? "translate-x-full border-l shadow-[-20px_0_50px_rgba(0,0,0,0.65)]"
              : "translate-x-0 border-r shadow-[20px_0_50px_rgba(0,0,0,0.65)]",
          )}
        >
          <AuthKineticStage
            state={kineticState}
            mode={activeMode}
            locale={locale}
            onToggleMode={() => switchMode(isRegister ? "login" : "register")}
          />
        </div>
      </div>
    </div>
  );
}
