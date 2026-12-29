-- Ace Gear Store — Supabase Hardening, Arabic Normalization Fix & Default-Deny RLS
-- Safe & idempotent: run once in the Supabase SQL Editor.
-- Preserves full server-side `postgres` / `service_role` access while blocking
-- PostgREST `anon` and `authenticated` roles from directly reading/writing Payload tables.

BEGIN;

-- 1) Recreate Arabic normalization functions with clean UTF-8 characters
--    Matches src/lib/core/search-normalize.ts:
--    - strips Arabic diacritics (U+064B..U+065F, U+0670) & tatweel (U+0640)
--    - maps أإآى -> اااي
--    - alt form maps ة -> ه
CREATE OR REPLACE FUNCTION public.normalize_arabic_base(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT trim(
    regexp_replace(
      translate(
        regexp_replace(
          lower(COALESCE(input, '')),
          '[\u064B-\u065F\u0670\u0640]',
          '',
          'g'
        ),
        'أإآى',
        'اااي'
      ),
      '[[:space:]]+',
      ' ',
      'g'
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.normalize_arabic_alt(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT replace(public.normalize_arabic_base(input), 'ة', 'ه');
$$;

-- 2) Refresh product_search_documents if present so existing rows use clean Arabic normalization
DO $$
BEGIN
  IF to_regclass('public.product_search_documents') IS NOT NULL THEN
    IF to_regclass('public.products_locales') IS NOT NULL THEN
      UPDATE public.product_search_documents psd
         SET normalized_title = public.normalize_arabic_base(COALESCE(NULLIF(trim(pl.title), ''), psd.normalized_title)),
             alt_title = CASE
               WHEN psd.locale = 'ar'
                 THEN public.normalize_arabic_alt(COALESCE(NULLIF(trim(pl.title), ''), psd.normalized_title))
               ELSE NULL
             END,
             normalized_description = CASE
               WHEN psd.normalized_description IS NOT NULL
                 THEN public.normalize_arabic_base(psd.normalized_description)
               ELSE NULL
             END,
             search_vector = to_tsvector(
               'simple',
               public.normalize_arabic_base(COALESCE(NULLIF(trim(pl.title), ''), psd.normalized_title))
                 || ' '
                 || COALESCE(public.normalize_arabic_base(psd.normalized_description), '')
             ),
             updated_at = NOW()
        FROM public.products_locales pl
       WHERE pl._parent_id = psd.product_id
         AND pl._locale::text = psd.locale;
    ELSE
      UPDATE public.product_search_documents
         SET normalized_title = public.normalize_arabic_base(normalized_title),
             alt_title = CASE
               WHEN locale = 'ar' THEN public.normalize_arabic_alt(normalized_title)
               ELSE NULL
             END,
             normalized_description = CASE
               WHEN normalized_description IS NOT NULL
                 THEN public.normalize_arabic_base(normalized_description)
               ELSE NULL
             END,
             search_vector = to_tsvector(
               'simple',
               public.normalize_arabic_base(normalized_title)
                 || ' '
                 || COALESCE(public.normalize_arabic_base(normalized_description), '')
             ),
             updated_at = NOW();
    END IF;
  END IF;
END
$$;

-- 3) Enable Row-Level Security (default-deny for anon & authenticated) across all public tables
--    Note: `postgres` (owner) and `service_role` bypass RLS automatically.
DO $$
DECLARE
  tbl RECORD;
BEGIN
  FOR tbl IN
    SELECT tablename
      FROM pg_tables
     WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);
  END LOOP;
END
$$;

COMMIT;

-- 4) Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
