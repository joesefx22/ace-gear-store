export type AppLocale = "ar" | "en";
export type AppTheme = "dark" | "light";

export type LocaleConfig = {
  lang: AppLocale;
  dir: "ltr" | "rtl";
  locale: "ar-EG" | "en-US";
  isRtl: boolean;
  currency: "EGP";
};

const LOCALE_CONFIG: Record<AppLocale, LocaleConfig> = {
  ar: { lang: "ar", dir: "rtl", locale: "ar-EG", isRtl: true, currency: "EGP" },
  en: { lang: "en", dir: "ltr", locale: "en-US", isRtl: false, currency: "EGP" },
};

export const DEFAULT_THEME: AppTheme = "dark";

const stripToDigits = (v: string | undefined): string => (v ?? "").replace(/\D/g, "");
const truthy = (v: string | undefined): boolean => v === "true" || v === "1";
const resolveLocale = (raw: string | undefined): AppLocale => (raw === "en" ? "en" : "ar");

export const publicEnv = {
  SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME || "Ace Gear Store",
  BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3344",
  SERVER_URL:
    process.env.NEXT_PUBLIC_SERVER_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    "http://localhost:3344",
  BLOB_URL: process.env.NEXT_PUBLIC_BLOB_URL || undefined,
  HERO_VIDEO_URL: (process.env.NEXT_PUBLIC_HERO_VIDEO_URL || "").trim() || undefined,
  HERO_FRAMES_BASE_URL: (process.env.NEXT_PUBLIC_HERO_FRAMES_BASE_URL || "").trim().replace(/\/+$/, "") || undefined,
  HERO_FRAMES_COUNT: Math.max(0, Number(process.env.NEXT_PUBLIC_HERO_FRAMES_COUNT || 0) || 0),
  LOCAL: LOCALE_CONFIG[resolveLocale(process.env.NEXT_PUBLIC_LANG)],

  PAYMENT_ENABLED: truthy(process.env.NEXT_PUBLIC_PAYMENT_ENABLED),
  SHIPPING_ENABLED: truthy(process.env.NEXT_PUBLIC_SHIPPING_ENABLED),

  WHATSAPP_NUMBER: stripToDigits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER),
  WHATSAPP_MESSAGE: (
    process.env.NEXT_PUBLIC_WHATSAPP_MESSAGE || "مرحباً، أريد تأكيد طلبي"
  ).trim(),
  CONTACT_PHONE: (process.env.NEXT_PUBLIC_CONTACT_PHONE || "").trim(),
  CONTACT_EMAIL: (process.env.NEXT_PUBLIC_CONTACT_EMAIL || "").trim(),

  SELL_FORM_URL: (process.env.NEXT_PUBLIC_SELL_FORM_URL || "").trim(),
  CUSTOM_FORM_URL: (process.env.NEXT_PUBLIC_CUSTOM_FORM_URL || "").trim(),
  OPS_DASHBOARD_URL:
    (process.env.NEXT_PUBLIC_OPS_DASHBOARD_URL || "").trim() ||
    "https://ai-commerce-os-core-api.vercel.app/dashboard",

  PAYMENT_INSTRUCTIONS: (
    process.env.NEXT_PUBLIC_PAYMENT_INSTRUCTIONS ||
    "الدفع عند الاستلام أو عبر InstaPay أو البطاقة/المحفظة — تواصل معنا عبر واتساب لأي استفسار."
  ).trim(),
  ORDER_THANK_YOU_MESSAGE: (
    process.env.NEXT_PUBLIC_ORDER_THANK_YOU_MESSAGE ||
    "شكراً لك! تم تسجيل طلبك وسنتواصل معك لتأكيد التفاصيل."
  ).trim(),

  GOOGLE_SITE_VERIFICATION: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  GOOGLE_ANALYTICS: process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS,
  GOOGLE_ADS: process.env.NEXT_PUBLIC_GOOGLE_ADS,
  TIKTOK_PIXEL: process.env.NEXT_PUBLIC_TIKTOK_PIXEL,
  META_PIXEL: process.env.NEXT_PUBLIC_META_PIXEL,
} as const;

export type PublicEnv = typeof publicEnv;
