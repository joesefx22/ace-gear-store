import { Cairo, Space_Grotesk } from "next/font/google";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AnalyticsLayout } from "@/components/layout/analytics";
import Footer from "@/components/layout/footer";
import Head from "@/components/layout/head";
import Header from "@/components/layout/header";
import { toMediaDTO } from "@/lib/core/adapter";
import {
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "@/lib/core/constants";
import { querySiteSettings } from "@/lib/dal/queries";
import { publicEnv } from "@/lib/env/public";
import Providers from "@/lib/providers";
import { generateMetadataLayout } from "@/lib/seo/metadata";

import "@/lib/styles/globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-num-family",
  display: "swap",
});

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

function assertLocale(raw: string): SupportedLocale {
  if ((SUPPORTED_LOCALES as readonly string[]).includes(raw)) {
    return raw as SupportedLocale;
  }
  notFound();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = assertLocale(rawLocale);
  try {
    const settings = await querySiteSettings(locale);
    return generateMetadataLayout(settings, locale);
  } catch {
    return {
      metadataBase: new URL(publicEnv.BASE_URL),
      title: publicEnv.SITE_NAME,
    };
  }
}

/**
 * Root storefront layout (V2.2.2 ISR Contract):
 * Strictly ZERO calls to `cookies()` or `headers()` here so all public pages
 * remain statically prerenderable / ISR-cached.
 */
export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = assertLocale(rawLocale);
  setRequestLocale(locale);
  const dir = locale === "ar" ? "rtl" : "ltr";

  let settings: any = null;
  try {
    settings = await querySiteSettings(locale);
  } catch {
    settings = null;
  }

  const logo = toMediaDTO(settings?.home?.logo);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${cairo.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <Head />
      <body>
        <Providers locale={locale}>
          <AnalyticsLayout />
          <div className="flex min-h-screen flex-col">
            <Header locale={locale} logo={logo} />
            <main className="flex-1">{children}</main>
            <Footer locale={locale} footer={settings?.footer} />
          </div>
        </Providers>
      </body>
    </html>
  );
}
