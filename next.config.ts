import withBundleAnalyzer from "@next/bundle-analyzer";
import { withPayload } from "@payloadcms/next/withPayload";
import createNextIntlPlugin from "next-intl/plugin";

import type { NextConfig } from "next";
import type { RemotePattern } from "next/dist/shared/lib/image-config";

import { publicEnv } from "./src/lib/env/public";

const withNextIntl = createNextIntlPlugin("./src/lib/intl/request.ts");
const withAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const isProd = process.env.NODE_ENV === "production";

const buildRemotePatterns = (): RemotePattern[] => {
  const patterns: RemotePattern[] = [];

  if (publicEnv.SERVER_URL) {
    const baseUrl = new URL(publicEnv.SERVER_URL);
    patterns.push({
      protocol: baseUrl.protocol.slice(0, -1) as "http" | "https",
      hostname: baseUrl.hostname,
      ...(baseUrl.port ? { port: baseUrl.port } : {}),
      pathname: "/api/media/file/**",
    });
    patterns.push({
      protocol: baseUrl.protocol.slice(0, -1) as "http" | "https",
      hostname: baseUrl.hostname,
      ...(baseUrl.port ? { port: baseUrl.port } : {}),
      pathname: "/api/media-assets/file/**",
    });
  }

  if (publicEnv.BLOB_URL) {
    const blobUrl = new URL(publicEnv.BLOB_URL);
    patterns.push({
      protocol: blobUrl.protocol.slice(0, -1) as "http" | "https",
      hostname: blobUrl.hostname,
      ...(blobUrl.port ? { port: blobUrl.port } : {}),
      pathname: "/**",
    });
  }

  patterns.push(
    { protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/**" },
    { protocol: "https", hostname: "*.r2.dev", pathname: "/**" },
  );

  return patterns;
};

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://connect.facebook.net https://analytics.tiktok.com https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https: wss:",
  "frame-src 'self' https://accept.paymob.com https://accept.paymobsolutions.com https://www.google.com",
  "media-src 'self' https: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accept.paymob.com https://accept.paymobsolutions.com",
  "frame-ancestors 'self'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  productionBrowserSourceMaps: false,
  typescript: { ignoreBuildErrors: false },
  images: {
    unoptimized: false,
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
    formats: ["image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: buildRemotePatterns(),
  },
  experimental: {
    optimizePackageImports: [
      "react-icons",
      "@radix-ui/react-label",
      "embla-carousel-react",
      "embla-carousel-auto-scroll",
      "sonner",
      "@vercel/analytics",
      "@vercel/speed-insights",
    ],
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-DNS-Prefetch-Control", value: "on" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ...(isProd
          ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
          : []),
        { key: "Content-Security-Policy", value: CSP },
      ],
    },
    {
      source: "/images/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
    {
      source: "/_next/static/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
  ],
};

export default withAnalyzer(withPayload(withNextIntl(nextConfig)));
