import { getRequestConfig } from "next-intl/server";

import ar from "./ar.json";
import en from "./en.json";

import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type SupportedLocale } from "@/lib/core/constants";

export type Messages = typeof en;
const MESSAGE_MAP: Record<SupportedLocale, Messages> = { ar: ar as Messages, en };

export function resolveSupportedLocale(raw?: string | null): SupportedLocale {
  return raw && (SUPPORTED_LOCALES as readonly string[]).includes(raw)
    ? (raw as SupportedLocale)
    : DEFAULT_LOCALE;
}

export function getMessagesForLocale(locale: SupportedLocale): Messages {
  return MESSAGE_MAP[locale] ?? MESSAGE_MAP[DEFAULT_LOCALE];
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = resolveSupportedLocale(requested);
  return { locale, messages: getMessagesForLocale(locale) };
});
