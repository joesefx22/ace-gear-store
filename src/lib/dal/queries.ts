import "server-only";

import { cache } from "react";

import { sql } from "@payloadcms/db-postgres/drizzle";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { getPayload, type Payload } from "payload";

import configPromise from "@payload-config";

import type { BrandDTO, ProductCardDTO, ProductDetailDTO } from "@/lib/core/types";

import { safeRevalidateTag } from "@/cms/collections/hooks";
import { buildVariantGroups, toBrandDTO, toMediaDTO, toProductCardDTO } from "@/lib/core/adapter";
import {
  CACHE_TAGS,
  type ProductCondition,
  type ProductTypeCode,
  type SportType,
  type SupportedLocale,
} from "@/lib/core/constants";
import { parseMinorUnits, serializeMinor } from "@/lib/core/money";
import { prepareSearchQuery } from "@/lib/core/search-normalize";

const SORT_MAP: Record<string, string> = {
  newest: "-createdAt",
  oldest: "createdAt",
  price_asc: "priceMinor",
  price_desc: "-priceMinor",
  popular: "-updatedAt",
};

const parseMulti = (value: string | string[] | undefined): string[] => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => v.trim()).filter(Boolean);
  return value.split(",").map((s) => s.trim()).filter(Boolean);
};

async function getDbPayload(): Promise<Payload> {
  return getPayload({ config: configPromise });
}

async function loadVariantAvailableMap(
  payload: Payload,
  productIds: number[],
): Promise<Map<number, number>> {
  const map = new Map<number, number>();
  if (!productIds.length) return map;
  const idList = sql.join(productIds.map((id) => sql`${id}`), sql`, `);
  const res = await payload.db.drizzle.execute(sql`
    SELECT product_id, COALESCE(SUM(available), 0)::int AS total_available
      FROM variants WHERE product_id IN (${idList}) GROUP BY product_id
  `);
  for (const row of res.rows ?? []) {
    map.set(Number((row as any).product_id), Number((row as any).total_available));
  }
  return map;
}

async function hydrateProductCards(payload: Payload, docs: any[]): Promise<ProductCardDTO[]> {
  const variantParentIds = docs
    .filter((d) => Boolean(d.enableVariants))
    .map((d) => Number(d.id));
  const availMap = await loadVariantAvailableMap(payload, variantParentIds);
  return docs.map((doc) => toProductCardDTO(doc, availMap.get(Number(doc.id)) ?? 0));
}

export const querySiteSettings = cache(async (locale: SupportedLocale = "ar") => {
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      return payload.findGlobal({ slug: "site-settings", locale, depth: 1 });
    },
    [`site-settings-${locale}`],
    {
      revalidate: 3600,
      tags: [safeRevalidateTag(CACHE_TAGS.SITE_SETTINGS), safeRevalidateTag(CACHE_TAGS.BOOTSTRAP)],
    },
  )();
});

export const queryBrands = cache(async (locale: SupportedLocale = "ar"): Promise<BrandDTO[]> => {
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      const res = await payload.find({
        collection: "brands",
        locale,
        depth: 1,
        limit: 100,
        pagination: false,
        sort: "canonicalName",
      });
      return res.docs.map(toBrandDTO).filter((b): b is BrandDTO => b !== null);
    },
    [`brands-${locale}`],
    { revalidate: 3600, tags: [safeRevalidateTag(CACHE_TAGS.BOOTSTRAP)] },
  )();
});

export const queryCategories = cache(async (locale: SupportedLocale = "ar") => {
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      const res = await payload.find({
        collection: "categories",
        locale,
        depth: 1,
        limit: 100,
        pagination: false,
        sort: "position",
        where: { _status: { equals: "published" } },
      });
      return res.docs;
    },
    [`categories-${locale}`],
    { revalidate: 3600, tags: [safeRevalidateTag(CACHE_TAGS.BOOTSTRAP)] },
  )();
});

export async function queryCategoryBySlug(slug: string, locale: SupportedLocale) {
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      const res = await payload.find({
        collection: "categories",
        locale,
        depth: 1,
        limit: 1,
        pagination: false,
        where: { and: [{ slug: { equals: slug } }, { _status: { equals: "published" } }] },
      });
      return res.docs[0] ?? null;
    },
    [`category-${locale}-${slug}`],
    {
      revalidate: 3600,
      tags: [safeRevalidateTag(CACHE_TAGS.category(slug)), safeRevalidateTag(CACHE_TAGS.BOOTSTRAP)],
    },
  )();
}

export async function queryHomeNewArrivals(
  locale: SupportedLocale,
  limit = 10,
): Promise<ProductCardDTO[]> {
  const safeLimit = Math.min(Math.max(1, limit), 24);
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      const res = await payload.find({
        collection: "products",
        locale,
        depth: 1,
        limit: safeLimit,
        pagination: false,
        sort: "-createdAt",
        where: { _status: { equals: "published" } },
      });
      return hydrateProductCards(payload, res.docs);
    },
    [`home-arrivals-${locale}-${safeLimit}`],
    { revalidate: 3600, tags: [safeRevalidateTag(CACHE_TAGS.PRODUCTS_LIST)] },
  )();
}

export async function querySportCounts(): Promise<{
  padel: number;
  tennis: number;
  shoes: number;
}> {
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      const res = await payload.db.drizzle.execute(sql`
        SELECT
          COUNT(*) FILTER (WHERE sport_type = 'padel')::int AS padel,
          COUNT(*) FILTER (WHERE sport_type = 'tennis')::int AS tennis,
          COUNT(*) FILTER (WHERE product_type = 'shoes' OR sport_type = 'shoes')::int AS shoes
        FROM products WHERE _status = 'published'
      `);
      const row = (res.rows?.[0] ?? {}) as any;
      return {
        padel: Number(row.padel ?? 0),
        tennis: Number(row.tennis ?? 0),
        shoes: Number(row.shoes ?? 0),
      };
    },
    ["sport-counts"],
    { revalidate: 3600, tags: [safeRevalidateTag(CACHE_TAGS.PRODUCTS_LIST)] },
  )();
}

export async function queryTopPublishedProductSlugs(
  limit = 50,
): Promise<string[]> {
  const safeLimit = Math.min(Math.max(1, limit), 200);
  try {
    const payload = await getDbPayload();
    const res = await payload.find({
      collection: "products",
      depth: 0,
      limit: safeLimit,
      pagination: false,
      sort: "-updatedAt",
      where: { _status: { equals: "published" } },
      select: { slug: true } as any,
    });
    return res.docs
      .map((doc: any) => String(doc?.slug ?? "").trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export type CatalogFilterInput = {
  locale: SupportedLocale;
  categorySlug?: string;
  sport?: string;
  type?: string;
  brand?: string;
  condition?: string;
  minPriceMinor?: string;
  maxPriceMinor?: string;
  q?: string;
  sort?: string;
  page?: number;
  limit?: number;
};

async function executeCatalogProductsQuery(
  input: CatalogFilterInput,
  page: number,
  limit: number,
): Promise<{ products: ProductCardDTO[]; totalCount: number; totalPages: number }> {
  const payload = await getDbPayload();

  const andConditions: any[] = [{ _status: { equals: "published" } }];
  if (input.categorySlug && input.categorySlug !== "/") {
    const catRes = await payload.find({
      collection: "categories",
      locale: input.locale,
      depth: 0,
      limit: 1,
      pagination: false,
      where: {
        and: [
          { slug: { equals: input.categorySlug } },
          { _status: { equals: "published" } },
        ],
      },
      select: { id: true } as any,
    });
    const cat = catRes.docs[0];
    if (!cat) return { products: [], totalCount: 0, totalPages: 0 };
    andConditions.push({ categories: { in: [cat.id] } });
  }
  const sports = parseMulti(input.sport);
  if (sports.length) andConditions.push({ sportType: { in: sports } });
  const types = parseMulti(input.type);
  if (types.length) andConditions.push({ productType: { in: types } });
  const conditions = parseMulti(input.condition);
  if (conditions.length) andConditions.push({ condition: { in: conditions } });

  const brandSlugs = parseMulti(input.brand).map((s) => s.toLowerCase());
  if (brandSlugs.length) {
    const brandRes = await payload.find({
      collection: "brands",
      depth: 0,
      limit: 50,
      pagination: false,
      where: { slug: { in: brandSlugs } },
      select: { id: true } as any,
    });
    const brandIds = brandRes.docs.map((b) => b.id);
    if (!brandIds.length) return { products: [], totalCount: 0, totalPages: 0 };
    andConditions.push({ brand: { in: brandIds } });
  }
  if (input.minPriceMinor) {
    andConditions.push({ priceMinor: { greater_than_equal: Number(parseMinorUnits(input.minPriceMinor)) } });
  }
  if (input.maxPriceMinor) {
    andConditions.push({ priceMinor: { less_than_equal: Number(parseMinorUnits(input.maxPriceMinor)) } });
  }
  if (input.q?.trim()) {
    const prepared = prepareSearchQuery(input.q.trim());
    if (prepared.base) {
      const searchRes = prepared.isShort
        ? await payload.db.drizzle.execute(sql`
            SELECT DISTINCT p.id
              FROM products p
              JOIN product_search_documents psd
                ON psd.product_id = p.id AND psd.locale = ${input.locale}
             WHERE p._status = 'published'
               AND (
                 psd.normalized_title LIKE ${prepared.likePrefixBase} ESCAPE '\\'
                 OR psd.alt_title LIKE ${prepared.likePrefixAlt} ESCAPE '\\'
                 OR EXISTS (
                   SELECT 1 FROM brand_aliases ba
                    WHERE ba.brand_id = p.brand_id
                      AND (ba.normalized_alias = ${prepared.base} OR ba.normalized_alias LIKE ${prepared.likePrefixBase} ESCAPE '\\')
                 )
               )
             LIMIT 200
          `)
        : await payload.db.drizzle.execute(sql`
            SELECT DISTINCT p.id
              FROM products p
              JOIN product_search_documents psd
                ON psd.product_id = p.id AND psd.locale = ${input.locale}
             WHERE p._status = 'published'
               AND (
                 psd.normalized_title = ${prepared.base}
                 OR psd.normalized_title LIKE ${prepared.likePrefixBase} ESCAPE '\\'
                 OR (${prepared.hasAltVariant} AND psd.alt_title LIKE ${prepared.likePrefixAlt} ESCAPE '\\')
                 OR psd.search_vector @@ plainto_tsquery('simple', ${prepared.base})
                 OR similarity(psd.normalized_title, ${prepared.base}) >= 0.25
                 OR EXISTS (
                   SELECT 1 FROM brand_aliases ba
                    WHERE ba.brand_id = p.brand_id
                      AND (
                        ba.normalized_alias = ${prepared.base}
                        OR ba.normalized_alias LIKE ${prepared.likePrefixBase} ESCAPE '\\'
                        OR similarity(ba.normalized_alias, ${prepared.base}) >= 0.45
                      )
                 )
               )
             LIMIT 200
          `);
      const hitIds = (searchRes.rows ?? []).map((r: any) => Number(r.id)).filter((id) => id > 0);
      if (!hitIds.length) return { products: [], totalCount: 0, totalPages: 0 };
      andConditions.push({ id: { in: hitIds } });
    }
  }

  const res = await payload.find({
    collection: "products",
    locale: input.locale,
    depth: 1,
    page,
    limit,
    pagination: true,
    sort: SORT_MAP[input.sort ?? ""] ?? "-createdAt",
    where: { and: andConditions },
  });
  const products = await hydrateProductCards(payload, res.docs);
  return { products, totalCount: res.totalDocs, totalPages: res.totalPages };
}

export async function queryCatalogProducts(
  input: CatalogFilterInput,
): Promise<{ products: ProductCardDTO[]; totalCount: number; totalPages: number }> {
  const page = Math.max(1, Math.floor(Number(input.page) || 1));
  const limit = Math.min(Math.max(1, Math.floor(Number(input.limit) || 12)), 48);

  const isUnfilteredFirstPage =
    page === 1 &&
    !input.brand?.trim() &&
    !input.condition?.trim() &&
    !input.minPriceMinor?.trim() &&
    !input.maxPriceMinor?.trim() &&
    !input.q?.trim() &&
    (!input.sort || input.sort === "newest");

  if (isUnfilteredFirstPage) {
    const categoryKey = input.categorySlug?.trim() || "";
    const sportKey = input.sport?.trim() || "";
    const typeKey = input.type?.trim() || "";
    const tags = [safeRevalidateTag(CACHE_TAGS.PRODUCTS_LIST)];
    if (categoryKey && categoryKey !== "/") {
      tags.push(safeRevalidateTag(CACHE_TAGS.category(categoryKey)));
    }

    return unstable_cache(
      () => executeCatalogProductsQuery(input, page, limit),
      [
        "catalog-default",
        input.locale,
        categoryKey,
        sportKey,
        typeKey,
        String(limit),
      ],
      { revalidate: 3600, tags },
    )();
  }

  return executeCatalogProductsQuery(input, page, limit);
}

export async function queryProductBySlug(
  slug: string,
  locale: SupportedLocale,
  options?: { draft?: boolean },
): Promise<ProductDetailDTO | null> {
  let isDraft = false;
  if (options?.draft) {
    try {
      isDraft = (await draftMode()).isEnabled;
    } catch {
      isDraft = false;
    }
  }

  const fetchDoc = async (): Promise<ProductDetailDTO | null> => {
    const payload = await getDbPayload();
    const prodRes = await payload.find({
      collection: "products",
      locale,
      depth: 2,
      draft: isDraft,
      overrideAccess: isDraft,
      limit: 1,
      pagination: false,
      where: {
        and: [{ slug: { equals: slug } }, ...(isDraft ? [] : [{ _status: { equals: "published" } }])],
      },
    });
    const raw = prodRes.docs[0] as any;
    if (!raw) return null;
    const productId = Number(raw.id);

    let variantData: Parameters<typeof buildVariantGroups>[0] = null;
    if (raw.enableVariants) {
      const variantsRes = await payload.find({
        collection: "variants",
        depth: 0,
        limit: 100,
        pagination: false,
        where: { product: { equals: productId } },
      });
      if (variantsRes.docs.length) {
        const optionIds = [
          ...new Set(
            variantsRes.docs.flatMap((v: any) =>
              Array.isArray(v.options) ? v.options.map(String) : [],
            ),
          ),
        ];
        const optionsRes = optionIds.length
          ? await payload.find({
              collection: "variantOptions" as any,
              locale,
              depth: 0,
              limit: 100,
              pagination: false,
              where: { id: { in: optionIds } },
            })
          : { docs: [] };
        const typeIds = [
          ...new Set(
            optionsRes.docs.map((o: any) =>
              String(typeof o.variantType === "object" ? o.variantType?.id : o.variantType),
            ),
          ),
        ];
        const typesRes = typeIds.length
          ? await payload.find({
              collection: "variantTypes" as any,
              locale,
              depth: 0,
              limit: 50,
              pagination: false,
              where: { id: { in: typeIds } },
            })
          : { docs: [] };
        variantData = {
          variants: variantsRes.docs,
          variantTypes: typesRes.docs,
          options: optionsRes.docs,
        };
      }
    }

    const { variantGroups, priceRangeMinor, totalVariantAvailable } =
      buildVariantGroups(variantData);
    const relatedIds = (Array.isArray(raw.relatedProducts) ? raw.relatedProducts : [])
      .map((r: any) => (typeof r === "object" && r !== null ? Number(r.id) : Number(r)))
      .filter((id: number) => Number.isSafeInteger(id) && id > 0 && id !== productId)
      .slice(0, 8);

    const relatedProducts = relatedIds.length
      ? await hydrateProductCards(
          payload,
          (
            await payload.find({
              collection: "products",
              locale,
              depth: 1,
              limit: relatedIds.length,
              pagination: false,
              where: { and: [{ id: { in: relatedIds } }, { _status: { equals: "published" } }] },
            })
          ).docs,
        )
      : [];

    const reviewsRes = await payload.find({
      collection: "reviews",
      depth: 0,
      limit: 50,
      pagination: false,
      sort: "-createdAt",
      where: { product: { equals: productId } },
    });
    const card = toProductCardDTO(raw, totalVariantAvailable);
    const gallery = (Array.isArray(raw.gallery) ? raw.gallery : [])
      .map((item: any) => {
        const media = toMediaDTO(item?.media);
        return media ? { media, isPrimary: Boolean(item?.isPrimary) } : null;
      })
      .filter(
        (
          x: any,
        ): x is { media: NonNullable<ReturnType<typeof toMediaDTO>>; isPrimary: boolean } =>
          x !== null,
      );
    const basePriceMinor = serializeMinor(parseMinorUnits(raw.priceMinor ?? 0));

    return {
      ...card,
      description: raw.description ?? null,
      conditionNotes: raw.conditionNotes ?? null,
      specs: raw.specs ? { ...raw.specs } : null,
      gallery,
      glbModelUrl: toMediaDTO(raw.glbModel)?.url ?? null,
      faqs: Array.isArray(raw.faqs)
        ? raw.faqs
            .filter((f: any) => f?.question && f?.answer)
            .map((f: any) => ({ question: String(f.question), answer: String(f.answer) }))
        : [],
      variantGroups,
      priceRangeMinor:
        variantGroups.length > 0
          ? priceRangeMinor
          : { min: basePriceMinor, max: basePriceMinor },
      relatedProducts,
      reviews: reviewsRes.docs.map((r: any) => ({
        id: Number(r.id),
        authorName: String(r.authorName ?? ""),
        title: String(r.title ?? ""),
        body: String(r.body ?? ""),
        rating: Number(r.rating ?? 5),
        createdAt: String(r.createdAt ?? ""),
      })),
      updatedAt: String(raw.updatedAt ?? ""),
    };
  };

  if (isDraft) return fetchDoc();
  return unstable_cache(fetchDoc, [`product-${locale}-${slug}`], {
    revalidate: 3600,
    tags: [safeRevalidateTag(CACHE_TAGS.product(slug)), safeRevalidateTag(CACHE_TAGS.PRODUCTS_LIST)],
  })();
}

export async function querySitemapData() {
  return unstable_cache(
    async () => {
      const payload = await getDbPayload();
      const [prodRes, catRes] = await Promise.all([
        payload.find({
          collection: "products",
          depth: 0,
          limit: 5000,
          pagination: false,
          sort: "-updatedAt",
          where: { _status: { equals: "published" } },
          select: { slug: true, updatedAt: true } as any,
        }),
        payload.find({
          collection: "categories",
          depth: 0,
          limit: 500,
          pagination: false,
          sort: "-updatedAt",
          where: { _status: { equals: "published" } },
          select: { slug: true, updatedAt: true } as any,
        }),
      ]);
      return {
        products: prodRes.docs.map((p: any) => ({
          slug: String(p.slug),
          updatedAt: String(p.updatedAt),
        })),
        categories: catRes.docs.map((c: any) => ({
          slug: String(c.slug),
          updatedAt: String(c.updatedAt),
        })),
      };
    },
    ["sitemap-data"],
    { revalidate: 3600, tags: [safeRevalidateTag(CACHE_TAGS.SITEMAP)] },
  )();
}

export type { ProductCondition, ProductTypeCode, SportType };
