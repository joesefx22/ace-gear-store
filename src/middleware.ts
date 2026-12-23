import { NextResponse, type NextRequest } from "next/server";

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/core/constants";

const BYPASS_PREFIXES = [
  "/api",
  "/admin",
  "/preview",
  "/_next",
  "/favicon",
  "/images",
  "/media",
  "/media3d",
  "/video",
  "/robots.txt",
  "/sitemap.xml",
  "/site.webmanifest",
];

const STATIC_EXT_RE =
  /\.(?:png|jpg|jpeg|webp|svg|ico|gif|glb|mp4|webm|css|js|map|json|woff2?|ttf)$/i;

/**
 * Locale prefix router (/ar and /en) with zero DB/auth calls so public pages stay ISR-compatible.
 * Does NOT inspect or trust `ace_auth` for any security decision.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (
    BYPASS_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    STATIC_EXT_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const hasLocale = SUPPORTED_LOCALES.some(
    (loc) => pathname === `/${loc}` || pathname.startsWith(`/${loc}/`),
  );

  if (hasLocale) {
    return NextResponse.next();
  }

  const target = req.nextUrl.clone();
  target.pathname = `/${DEFAULT_LOCALE}${pathname === "/" ? "" : pathname}`;
  target.search = search;
  return NextResponse.redirect(target, 307);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
