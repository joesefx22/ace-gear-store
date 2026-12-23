import { NextIntlClientProvider } from "next-intl";

import type { ReactNode } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { getMessagesForLocale } from "@/lib/intl/request";

export const IntlProvider = ({
  children,
  locale,
}: {
  children: ReactNode;
  locale: SupportedLocale;
}) => {
  return (
    <NextIntlClientProvider locale={locale} messages={getMessagesForLocale(locale)}>
      {children}
    </NextIntlClientProvider>
  );
};
