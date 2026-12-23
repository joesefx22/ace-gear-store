"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Script from "next/script";

import { publicEnv } from "@/lib/env/public";

export const AnalyticsLayout = () => {
  if (process.env.NODE_ENV !== "production") return null;

  return (
    <>
      <Analytics />
      <SpeedInsights />

      {publicEnv.GOOGLE_ANALYTICS ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${publicEnv.GOOGLE_ANALYTICS}`}
            strategy="afterInteractive"
          />
          <Script
            id="google-analytics"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${publicEnv.GOOGLE_ANALYTICS}');`,
            }}
          />
        </>
      ) : null}

      {publicEnv.GOOGLE_ADS ? (
        <Script
          id="google-ads"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('config','${publicEnv.GOOGLE_ADS}');`,
          }}
        />
      ) : null}

      {publicEnv.TIKTOK_PIXEL ? (
        <Script
          id="tiktok-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","setUserProperties","set","reset"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++){ttq.setAndDefer(ttq,ttq.methods[i])}ttq.load=function(e){var i="https://analytics.tiktok.com/i18n/pixel/events.js";var o=d.createElement("script");o.type="text/javascript";o.async=true;o.src=i+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${publicEnv.TIKTOK_PIXEL}');ttq.page()}(window,document,'ttq');`,
          }}
        />
      ) : null}

      {publicEnv.META_PIXEL ? (
        <Script
          id="meta-pixel"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${publicEnv.META_PIXEL}');fbq('track','PageView');`,
          }}
        />
      ) : null}
    </>
  );
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    ttq?: { track: (name: string) => void };
    gtag?: (...args: unknown[]) => void;
  }
}

export const trackPixelEvent = (name: string): void => {
  if (process.env.NODE_ENV !== "production" || typeof window === "undefined") {
    return;
  }
  if (typeof window.fbq === "function") window.fbq("trackCustom", name);
  if (typeof window.ttq?.track === "function") window.ttq.track(name);
  if (typeof window.gtag === "function") window.gtag("event", name);
};
