"use client";

import { useCallback, useEffect, useState } from "react";

import { type AppTheme, DEFAULT_THEME } from "@/lib/env/public";

export const themeLocalStorageKey = "ace-theme";
export type Theme = AppTheme;

const isValidTheme = (value: string | null): value is Theme =>
  value === "dark" || value === "light";

const readStoredTheme = (): Theme => {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const stored = window.localStorage.getItem(themeLocalStorageKey);
    return isValidTheme(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
};

function applyThemeToDom(next: Theme): void {
  document.documentElement.setAttribute("data-theme", next);
  document.documentElement.classList.toggle("dark", next === "dark");
}

export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const [theme, setThemeState] = useState<Theme>(DEFAULT_THEME);

  useEffect(() => {
    const initial = readStoredTheme();
    setThemeState(initial);
    applyThemeToDom(initial);
    const onStorage = (e: StorageEvent) => {
      if (e.key === themeLocalStorageKey) {
        const next = readStoredTheme();
        setThemeState(next);
        applyThemeToDom(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    try {
      window.localStorage.setItem(themeLocalStorageKey, next);
    } catch {}
    applyThemeToDom(next);
    setThemeState(next);
  }, []);

  return { theme, setTheme };
}
