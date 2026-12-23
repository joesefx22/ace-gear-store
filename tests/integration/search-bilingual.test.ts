import { randomUUID } from "node:crypto";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { prepareSearchQuery } from "@/lib/core/search-normalize";

import { getTestPayload } from "./helpers/db-setup";

const RUN_DB = Boolean(process.env.DATABASE_URL);

describe.skipIf(!RUN_DB)(
  "Bilingual AR/EN search, BrandAliases, Short Prefix & EXPLAIN (ANALYZE, BUFFERS)",
  () => {
    it("matches Arabic alef/ta-marbuta variants, brand aliases, 2-char prefixes, and produces a valid EXPLAIN plan", async () => {
      const payload = await getTestPayload();
      const tag = randomUUID().slice(0, 6);

      const brand = await payload.create({
        collection: "brands",
        locale: "ar",
        overrideAccess: true,
        data: {
          canonicalName: `Adidas-${tag}`,
          displayName: `أديداس ${tag}`,
          slug: `adidas-${tag}`,
        } as any,
      });

      for (const [alias, lang] of [
        ["adidas", "en"],
        ["أديداس", "ar"],
        ["اديداس", "ar"],
      ] as const) {
        await payload.create({
          collection: "brand-aliases",
          overrideAccess: true,
          data: { brand: brand.id, alias: `${alias} ${tag}`, language: lang } as any,
        });
      }

      const prod = await payload.create({
        collection: "products",
        locale: "ar",
        overrideAccess: true,
        data: {
          title: `شنطة بادل أديداس 98 ${tag}`,
          slug: `bag-adidas-98-${tag}`,
          brand: brand.id,
          sportType: "padel",
          productType: "bag",
          condition: "new",
          enableVariants: false,
          priceMinor: 250000,
          onHand: 2,
          reserved: 0,
          quarantined: 0,
          description: {
            root: {
              type: "root",
              format: "",
              indent: 0,
              version: 1,
              direction: null,
              children: [
                {
                  type: "paragraph",
                  format: "",
                  indent: 0,
                  version: 1,
                  direction: null,
                  textStyle: "",
                  textFormat: 0,
                  children: [
                    {
                      mode: "normal",
                      text: "شنطة مضارب بادل أصلية",
                      type: "text",
                      style: "",
                      detail: 0,
                      format: 0,
                      version: 1,
                    },
                  ],
                },
              ],
            },
          },
          _status: "published",
        } as any,
      });

      const prodId = Number(prod.id);
      const titleAr = `شنطة بادل أديداس 98 ${tag}`;
      const titleEn = `Adidas 98 Padel Bag ${tag}`;

      await payload.db.drizzle.execute(sql`
        INSERT INTO product_search_documents (product_id, locale, normalized_title, alt_title, normalized_description, search_vector)
        VALUES
          (${prodId}, 'ar', normalize_arabic_base(${titleAr}), normalize_arabic_alt(${titleAr}), 'شنطة مضارب', to_tsvector('simple', normalize_arabic_base(${titleAr}))),
          (${prodId}, 'en', normalize_arabic_base(${titleEn}), NULL, 'padel bag', to_tsvector('simple', normalize_arabic_base(${titleEn})))
        ON CONFLICT (product_id, locale) DO UPDATE SET
          normalized_title = EXCLUDED.normalized_title,
          alt_title = EXCLUDED.alt_title,
          normalized_description = EXCLUDED.normalized_description,
          search_vector = EXCLUDED.search_vector
      `);

      const qTa = prepareSearchQuery("شنطه بادل");
      const taHits = await payload.db.drizzle.execute(sql`
        SELECT product_id FROM product_search_documents
         WHERE locale = 'ar'
           AND (normalized_title LIKE ${qTa.likePrefixBase} ESCAPE '\\' OR alt_title LIKE ${qTa.likePrefixAlt} ESCAPE '\\')
      `);
      expect((taHits.rows ?? []).some((r: any) => Number(r.product_id) === prodId)).toBe(true);

      const qBrand = prepareSearchQuery(`اديداس ${tag}`);
      const brandHits = await payload.db.drizzle.execute(sql`
        SELECT p.id
          FROM products p
          JOIN brand_aliases ba ON ba.brand_id = p.brand_id
         WHERE ba.normalized_alias = ${qBrand.base}
      `);
      expect((brandHits.rows ?? []).some((r: any) => Number(r.id) === prodId)).toBe(true);

      const qShort = prepareSearchQuery("ad");
      expect(qShort.isShort).toBe(true);
      const shortHits = await payload.db.drizzle.execute(sql`
        SELECT product_id FROM product_search_documents
         WHERE locale = 'en'
           AND normalized_title LIKE ${qShort.likePrefixBase} ESCAPE '\\'
      `);
      expect((shortHits.rows ?? []).some((r: any) => Number(r.product_id) === prodId)).toBe(true);

      const explainRes = await payload.db.drizzle.execute(sql`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
        SELECT product_id
          FROM product_search_documents
         WHERE locale = 'ar'
           AND search_vector @@ plainto_tsquery('simple', ${qTa.base})
         LIMIT 8
      `);
      const planJson = (explainRes.rows?.[0] as any)?.["QUERY PLAN"]?.[0];
      expect(planJson).toBeDefined();
      expect(Number(planJson["Execution Time"] ?? 0)).toBeLessThan(100);
    });
  },
);
