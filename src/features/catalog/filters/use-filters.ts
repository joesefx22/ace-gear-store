"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";

import type { SortOption } from "@/lib/core/constants";

export function useFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const paramsString = searchParams.toString();

  const pushDebounced = useCallback(
    (nextParams: URLSearchParams, immediate = false) => {
      nextParams.delete("page");
      const qs = nextParams.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;

      if (timerRef.current) clearTimeout(timerRef.current);
      if (immediate) {
        router.push(target, { scroll: false });
        return;
      }
      timerRef.current = setTimeout(() => {
        router.push(target, { scroll: false });
      }, 280);
    },
    [pathname, router],
  );

  const getMulti = useCallback(
    (key: string): string[] => {
      const raw = new URLSearchParams(paramsString).get(key);
      if (!raw) return [];
      return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    },
    [paramsString],
  );

  const getSingle = useCallback(
    (key: string): string | undefined => {
      return new URLSearchParams(paramsString).get(key) ?? undefined;
    },
    [paramsString],
  );

  const setMultiple = useCallback(
    (
      updates: Record<string, string | null | undefined>,
      options: { immediate?: boolean } = {},
    ) => {
      const next = new URLSearchParams(paramsString);
      for (const [k, v] of Object.entries(updates)) {
        if (!v) next.delete(k);
        else next.set(k, v);
      }
      pushDebounced(next, options.immediate);
    },
    [paramsString, pushDebounced],
  );

  const toggleMulti = useCallback(
    (key: string, value: string) => {
      const current = getMulti(key);
      const nextValues = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      setMultiple({ [key]: nextValues.length ? nextValues.join(",") : null });
    },
    [getMulti, setMultiple],
  );

  const setSingle = useCallback(
    (key: string, value: string | null | undefined, immediate = false) => {
      setMultiple({ [key]: value }, { immediate });
    },
    [setMultiple],
  );

  const clearKey = useCallback(
    (key: string) => setMultiple({ [key]: null }, { immediate: true }),
    [setMultiple],
  );

  const clearAll = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    router.push(pathname, { scroll: false });
  }, [pathname, router]);

  const brands = useMemo(() => getMulti("brand"), [getMulti]);
  const conditions = useMemo(() => getMulti("condition"), [getMulti]);
  const sports = useMemo(() => getMulti("sport"), [getMulti]);
  const types = useMemo(() => getMulti("type"), [getMulti]);
  const minPriceMinor = useMemo(() => getSingle("minPriceMinor"), [getSingle]);
  const maxPriceMinor = useMemo(() => getSingle("maxPriceMinor"), [getSingle]);
  const q = useMemo(() => getSingle("q"), [getSingle]);
  const sort = useMemo(
    () => (getSingle("sort") as SortOption) ?? "newest",
    [getSingle],
  );

  const activeCount = useMemo(
    () =>
      brands.length +
      conditions.length +
      sports.length +
      types.length +
      (minPriceMinor || maxPriceMinor ? 1 : 0) +
      (q ? 1 : 0),
    [brands, conditions, sports, types, minPriceMinor, maxPriceMinor, q],
  );

  return {
    brands,
    conditions,
    sports,
    types,
    minPriceMinor,
    maxPriceMinor,
    q,
    sort,
    activeCount,
    hasActiveFilters: activeCount > 0,
    toggleMulti,
    setSingle,
    setMultiple,
    clearKey,
    clearAll,
  };
}
