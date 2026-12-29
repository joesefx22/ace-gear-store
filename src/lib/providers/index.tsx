import type { ReactNode } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { publicEnv } from "@/lib/env/public";
import { getMessagesForLocale } from "@/lib/intl/request";
import { LazyEcommerceProvider } from "@/lib/providers/ecommerce";
import { IntlProvider } from "@/lib/providers/intl";
import { SonnerProvider } from "@/lib/providers/sonner";

export default function Providers({
  children,
  locale,
}: {
  children: ReactNode;
  locale: SupportedLocale;
}) {
  return (
    <IntlProvider locale={locale} messages={getMessagesForLocale(locale)}>
      <SonnerProvider />
      <LazyEcommerceProvider serverURL={publicEnv.SERVER_URL}>
        {children}
      </LazyEcommerceProvider>
    </IntlProvider>
  );
}
