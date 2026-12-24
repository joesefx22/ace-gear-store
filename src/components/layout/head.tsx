import Script from "next/script";
import { DEFAULT_THEME, publicEnv } from "@/lib/env/public";

export default function Head() {
  const preconnectHosts = [
    ...new Set(
      [publicEnv.SERVER_URL, publicEnv.BLOB_URL].filter(
        (u): u is string => Boolean(u),
      ),
    ),
  ];

  const themeInitScript = `(function(){try{var k='ace-theme';var s=localStorage.getItem(k);var t=(s==='dark'||s==='light')?s:'${DEFAULT_THEME}';document.documentElement.setAttribute('data-theme',t);if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){document.documentElement.setAttribute('data-theme','${DEFAULT_THEME}');}})();`;

  return (
    // eslint-disable-next-line @next/next/no-head-element
    <head>
      {preconnectHosts.map((url) => (
        <link
          key={`preconnect-${url}`}
          rel="preconnect"
          href={url}
          crossOrigin="anonymous"
        />
      ))}
      <Script id="ace-theme-init" strategy="beforeInteractive">{themeInitScript}</Script>
    </head>
  );
}
