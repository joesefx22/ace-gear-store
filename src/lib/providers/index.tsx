import { EcommerceProvider } from "@payloadcms/plugin-ecommerce/client/react";

import type { ReactNode } from "react";

import type { SupportedLocale } from "@/lib/core/constants";

import { publicEnv } from "@/lib/env/public";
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
    <IntlProvider locale={locale}>
      <SonnerProvider />
      <EcommerceProvider
        enableVariants={true}
        api={{
          serverURL: publicEnv.SERVER_URL,
          cartsFetchQuery: {
            depth: 2,
            populate: {
              products: {
                slug: true,
                title: true,
                primaryImage: true,
                priceMinor: true,
                enableVariants: true,
                onHand: true,
                reserved: true,
                quarantined: true,
              },
              variants: {
                sku: true,
                priceMinor: true,
                options: true,
                onHand: true,
                reserved: true,
                quarantined: true,
              },
            },
          },
        }}
      >
        {children}
      </EcommerceProvider>
    </IntlProvider>
  );
}
