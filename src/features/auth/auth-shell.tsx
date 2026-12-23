"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { toast } from "sonner";

import type { SupportedLocale } from "@/lib/core/constants";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Label from "@/components/ui/label";
import { localePath } from "@/lib/core/util";

function setVisualAuthCookie(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `ace_auth=1; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${secure}`;
}

export default function AuthShell({
  mode,
  locale,
}: {
  mode: "login" | "register";
  locale: SupportedLocale;
}) {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/users/login";
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register" ? { name, email, password } : { email, password },
        ),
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
          await fetch("/api/cart/merge", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ guestCartId: Number(storedCartId) }),
          });
        }
      } catch {}

      const isAdmin =
        Array.isArray(data?.user?.roles) && data.user.roles.includes("admin");
      router.push(isAdmin ? "/admin" : localePath(locale, "/account/orders"));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
      setLoading(false);
    }
  };

  return (
    <div className="layout-container flex min-h-[75vh] items-center justify-center py-12">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-surface shadow-lg md:grid-cols-2">
        <div className="p-7 sm:p-10">
          <h1 className="text-2xl font-extrabold text-foreground">
            {mode === "login" ? t("loginTitle") : t("registerTitle")}
          </h1>
          <p className="mt-1.5 text-sm text-text-secondary">
            {mode === "login" ? t("loginSubtitle") : t("registerSubtitle")}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {mode === "register" ? (
              <div>
                <Label htmlFor="auth-name">{t("fullName")}</Label>
                <Input
                  id="auth-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            ) : null}

            <div>
              <Label htmlFor="auth-email">{t("email")}</Label>
              <Input
                id="auth-email"
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <Label htmlFor="auth-password">{t("password")}</Label>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPass ? "text" : "password"}
                  dir="ltr"
                  required
                  minLength={mode === "register" ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  className="pe-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-foreground"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? (
                    <FiEyeOff className="h-4 w-4" />
                  ) : (
                    <FiEye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" disabled={loading} className="w-full">
              {loading
                ? "..."
                : mode === "login"
                  ? t("loginBtn")
                  : t("registerBtn")}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-text-muted">
            <span className="h-px flex-1 bg-border" />
            <span>{t("or")}</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <a
            href={`/api/auth/google?locale=${locale}`}
            className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-border-strong bg-background text-sm font-semibold text-foreground transition hover:border-foreground"
          >
            <FcGoogle className="h-5 w-5" />
            <span>{t("googleBtn")}</span>
          </a>

          <p className="mt-6 text-center text-sm text-text-secondary">
            {mode === "login" ? t("needAccount") : t("haveAccount")}{" "}
            <Link
              href={localePath(
                locale,
                mode === "login" ? "/register" : "/login",
              )}
              className="font-bold text-accent-primary hover:underline"
            >
              {mode === "login" ? t("registerBtn") : t("loginBtn")}
            </Link>
          </p>
        </div>

        <div className="hidden flex-col justify-between bg-[#0a0b0e] p-10 text-white md:flex">
          <span className="text-xl font-extrabold tracking-tight">
            Ace Gear<span className="text-accent-primary">.</span>
          </span>
          <div className="space-y-3">
            <div className="h-1 w-12 rounded-full bg-accent-primary" />
            <h2 className="text-2xl font-extrabold leading-snug">
              {locale === "en"
                ? "Verified gear. Zero guesswork."
                : "معدات أصلية مفحوصة. ثقة كاملة في كل صفقة."}
            </h2>
            <p className="text-sm text-[#a1a7b5]">
              {locale === "en"
                ? "Track orders, submit C2B sell requests privately, and manage returns from one dashboard."
                : "تابع طلباتك، اعرض معداتك للبيع بسرية، وأدر المرتجعات من مكان واحد."}
            </p>
          </div>
          <span className="num-tabular text-xs text-[#6f7687]">
            PADEL • TENNIS • COURT SHOES
          </span>
        </div>
      </div>
    </div>
  );
}
