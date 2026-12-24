import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/core/constants";
import { logger } from "@/lib/core/logger";
import { parseMinorUnits, serializeMinor } from "@/lib/core/money";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/core/rate-limit";
import { prepareSearchQuery } from "@/lib/core/search-normalize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rate = await checkRateLimit(`search:${ip}`, RATE_LIMITS.search);
  if (!rate.allowed) {
    return NextResponse.json({ message: "Too many requests" }, { status: 429 });
  }

  const url = new URL(req.url);
  const rawQuery = url.searchParams.get("q")?.trim() ?? "";
  const rawLocale = url.searchParams.get("locale");
  const locale =
    rawLocale && (SUPPORTED_LOCALES as readonly string[]).includes(rawLocale)
      ? rawLocale
      : DEFAULT_LOCALE;

  if (rawQuery.length < 2) {
    return NextResponse.json({ docs: [] });
  }
  if (rawQuery.length > 100) {
    return NextResponse.json({ message: "Query too long" }, { status: 400 });
  }

  const prepared = prepareSearchQuery(rawQuery);
  if (!prepared.base) {
    return NextResponse.json({ docs: [] });
  }

  const payload = await getPayload({ config: configPromise });

  try {
    const result = prepared.isShort
      ? await payload.db.drizzle.execute(sql`
          WITH brand_hits AS (
            SELECT
              brand_id,
              BOOL_OR(normalized_alias = ${prepared.base}) AS exact_brand
              FROM brand_aliases
             WHERE normalized_alias = ${prepared.base}
                OR normalized_alias LIKE ${prepared.likePrefixBase} ESCAPE '\\'
             GROUP BY brand_id
          )
          SELECT
            p.id,
            p.slug,
            p.price_minor,
            p.condition,
            p.condition_grade,
            p.sport_type,
            p.product_type,
            p.primary_image_id,
            COALESCE(pl.title, '') AS title,
            b.canonical_name AS brand_name,
            CASE
              WHEN psd.normalized_title = ${prepared.base} THEN 100
              WHEN bh.exact_brand THEN 90
              WHEN psd.normalized_title LIKE ${prepared.likePrefixBase} ESCAPE '\\' THEN 80
              WHEN psd.alt_title LIKE ${prepared.likePrefixAlt} ESCAPE '\\' THEN 75
              ELSE 60
            END AS rank_score
          FROM products p
          LEFT JOIN products_locales pl
            ON pl._parent_id = p.id AND pl._locale = ${locale}
          JOIN product_search_documents psd
            ON psd.product_id = p.id AND psd.locale = ${locale}
          LEFT JOIN brands b ON b.id = p.brand_id
          LEFT JOIN brand_hits bh ON bh.brand_id = p.brand_id
          WHERE p._status = 'published'
            AND (
              psd.normalized_title LIKE ${prepared.likePrefixBase} ESCAPE '\\'
              OR psd.alt_title LIKE ${prepared.likePrefixAlt} ESCAPE '\\'
              OR bh.brand_id IS NOT NULL
            )
          ORDER BY rank_score DESC, p.updated_at DESC
          LIMIT 8
        `)
      : await payload.db.drizzle.execute(sql`
          WITH brand_hits AS (
            SELECT DISTINCT brand_id
              FROM brand_aliases
             WHERE normalized_alias = ${prepared.base}
                OR normalized_alias LIKE ${prepared.likePrefixBase} ESCAPE '\\'
                OR similarity(normalized_alias, ${prepared.base}) >= 0.45
          )
          SELECT
            p.id,
            p.slug,
            p.price_minor,
            p.condition,
            p.condition_grade,
            p.sport_type,
            p.product_type,
            p.primary_image_id,
            COALESCE(pl.title, '') AS title,
            b.canonical_name AS brand_name,
            (
              CASE WHEN psd.normalized_title = ${prepared.base} THEN 100 ELSE 0 END +
              CASE WHEN bh.brand_id IS NOT NULL THEN 45 ELSE 0 END +
              CASE WHEN psd.search_vector @@ plainto_tsquery('simple', ${prepared.base})
                   THEN 30 + (ts_rank(psd.search_vector, plainto_tsquery('simple', ${prepared.base})) * 20)
                   ELSE 0 END +
              CASE WHEN ${prepared.hasAltVariant} AND psd.alt_title LIKE ${prepared.likePrefixAlt} ESCAPE '\\'
                   THEN 25 ELSE 0 END +
              GREATEST(similarity(psd.normalized_title, ${prepared.base}), 0) * 35
            ) AS rank_score
          FROM products p
          LEFT JOIN products_locales pl
            ON pl._parent_id = p.id AND pl._locale = ${locale}
          JOIN product_search_documents psd
            ON psd.product_id = p.id AND psd.locale = ${locale}
          LEFT JOIN brands b ON b.id = p.brand_id
          LEFT JOIN brand_hits bh ON bh.brand_id = p.brand_id
          WHERE p._status = 'published'
            AND (
              psd.normalized_title = ${prepared.base}
              OR psd.normalized_title LIKE ${prepared.likePrefixBase} ESCAPE '\\'
              OR (${prepared.hasAltVariant} AND psd.alt_title LIKE ${prepared.likePrefixAlt} ESCAPE '\\')
              OR bh.brand_id IS NOT NULL
              OR psd.search_vector @@ plainto_tsquery('simple', ${prepared.base})
              OR similarity(psd.normalized_title, ${prepared.base}) >= 0.25
            )
          ORDER BY rank_score DESC, p.updated_at DESC
          LIMIT 8
        `);

    const rows = (result.rows ?? []) as any[];
    if (!rows.length) return NextResponse.json({ docs: [] });

    const imageIds = [
      ...new Set(
        rows
          .map((r) => (r.primary_image_id ? Number(r.primary_image_id) : 0))
          .filter((id) => id > 0),
      ),
    ];

    const mediaMap = new Map<number, { url: string; alt: string }>();
    if (imageIds.length) {
      const mediaRes = await payload.find({
        collection: "media-assets",
        locale,
        depth: 0,
        limit: imageIds.length,
        pagination: false,
        where: { id: { in: imageIds } },
      });
      for (const m of mediaRes.docs as any[]) {
        if (m?.url) {
          mediaMap.set(Number(m.id), { url: String(m.url), alt: String(m.alt ?? "") });
        }
      }
    }

    const docs = rows.map((r) => ({
      id: Number(r.id),
      slug: String(r.slug),
      title: String(r.title),
      brandName: r.brand_name ? String(r.brand_name) : null,
      sportType: r.sport_type,
      productType: r.product_type,
      condition: r.condition,
      conditionGrade: r.condition_grade ?? null,
      priceMinor: serializeMinor(parseMinorUnits(r.price_minor ?? 0)),
      image: r.primary_image_id
        ? (mediaMap.get(Number(r.primary_image_id)) ?? null)
        : null,
    }));

    return NextResponse.json({ docs });
  } catch (err) {
    logger.error({ err, locale }, "Search query failed");
    return NextResponse.json({ message: "Search failed" }, { status: 500 });
  }
}
