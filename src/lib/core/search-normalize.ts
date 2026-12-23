const ARABIC_DIACRITICS_AND_TATWEEL = /[\u064B-\u065F\u0670\u0640]/g;

export function normalizeSearchText(input: string): string {
  return (input || "")
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_AND_TATWEEL, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function toArabicAltForm(normalizedBase: string): string {
  return normalizedBase.replace(/ة/g, "ه");
}

export function isShortSearchQuery(normalizedBase: string): boolean {
  return normalizedBase.length > 0 && normalizedBase.length < 3;
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function prepareSearchQuery(rawQuery: string) {
  const base = normalizeSearchText(rawQuery);
  const alt = toArabicAltForm(base);
  return {
    base,
    alt,
    hasAltVariant: alt !== base,
    isShort: isShortSearchQuery(base),
    likePrefixBase: `${escapeLikePattern(base)}%`,
    likePrefixAlt: `${escapeLikePattern(alt)}%`,
  };
}
