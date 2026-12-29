"use client";

import { NextIntlClientProvider } from "next-intl";

import type { ReactNode } from "react";

import type { SupportedLocale } from "@/lib/core/constants";
import type { Messages } from "@/lib/intl/request";

export const IntlProvider = ({
  children,
  locale,
  messages,
}: {
  children: ReactNode;
  locale: SupportedLocale;
  messages: Messages;
}) => {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={messages}
      timeZone="Africa/Cairo"
      formats={{}}
    >
      {children}
    </NextIntlClientProvider>
  );
};
