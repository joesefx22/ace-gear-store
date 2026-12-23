export const SUPPORTED_LOCALES = ["ar", "en"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SupportedLocale = "ar";

export const SPORT_TYPES = ["padel", "tennis", "shoes", "general"] as const;
export type SportType = (typeof SPORT_TYPES)[number];

export const PRODUCT_TYPES = [
  "racket",
  "shoes",
  "bag",
  "balls",
  "grip",
  "accessory",
] as const;
export type ProductTypeCode = (typeof PRODUCT_TYPES)[number];

export const PRODUCT_CONDITIONS = ["new", "used"] as const;
export type ProductCondition = (typeof PRODUCT_CONDITIONS)[number];

export const CONDITION_GRADES = ["like_new", "excellent", "good", "fair"] as const;
export type ConditionGrade = (typeof CONDITION_GRADES)[number];

export const RACKET_SHAPES = ["round", "teardrop", "diamond"] as const;
export const RACKET_BALANCES = ["head_light", "balanced", "head_heavy"] as const;
export const RACKET_SURFACES = [
  "carbon_18k",
  "carbon_12k",
  "carbon_3k",
  "fiberglass",
  "hybrid",
] as const;
export const RACKET_CORES = ["soft", "medium", "hard"] as const;
export const COURT_TYPES = ["padel_turf", "clay", "hard", "all_court"] as const;

export const SORT_OPTIONS = [
  "newest",
  "oldest",
  "price_asc",
  "price_desc",
  "popular",
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const CACHE_TAGS = {
  BOOTSTRAP: "bootstrap",
  SITE_SETTINGS: "site-settings",
  PRODUCTS_LIST: "products-list",
  SITEMAP: "sitemap",
  product: (slug: string) => `products-${slug}`,
  category: (slug: string) => `categories-${slug}`,
} as const;

export const RESERVATION_TTL_MINUTES = {
  paymob: 15,
  instapay: 60 * 24,
  cod: 60 * 24,
} as const;

export const DEFAULT_EGYPT_GOVERNORATES = [
  { code: "CAI", nameAr: "القاهرة", nameEn: "Cairo", feeMinor: 6500n, daysAr: "1-2 يوم عمل", daysEn: "1-2 business days" },
  { code: "GIZ", nameAr: "الجيزة", nameEn: "Giza", feeMinor: 6500n, daysAr: "1-2 يوم عمل", daysEn: "1-2 business days" },
  { code: "ALX", nameAr: "الإسكندرية", nameEn: "Alexandria", feeMinor: 8500n, daysAr: "2-3 أيام عمل", daysEn: "2-3 business days" },
  { code: "DEL", nameAr: "محافظات الدلتا", nameEn: "Delta Governorates", feeMinor: 9500n, daysAr: "2-4 أيام عمل", daysEn: "2-4 business days" },
  { code: "CNL", nameAr: "مدن القناة", nameEn: "Canal Cities", feeMinor: 9500n, daysAr: "2-4 أيام عمل", daysEn: "2-4 business days" },
  { code: "UPP", nameAr: "صعيد مصر والبحر الأحمر", nameEn: "Upper Egypt & Red Sea", feeMinor: 11500n, daysAr: "3-5 أيام عمل", daysEn: "3-5 business days" },
] as const;

export const SPORT_ACCENTS: Record<SportType, { color: string; hex: string; glow: string }> = {
  padel: { color: "var(--accent-padel)", hex: "#00B8FF", glow: "rgba(0, 184, 255, 0.22)" },
  tennis: { color: "var(--accent-primary)", hex: "#FF5A26", glow: "rgba(255, 90, 38, 0.22)" },
  shoes: { color: "var(--accent-shoes)", hex: "#10B981", glow: "rgba(16, 185, 129, 0.22)" },
  general: { color: "var(--accent-primary)", hex: "#FF5A26", glow: "rgba(255, 90, 38, 0.22)" },
};
