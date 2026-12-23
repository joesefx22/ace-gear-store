import { sql } from "@payloadcms/db-postgres/drizzle";

import type { Payload, PayloadRequest } from "payload";

import { extractRichTextText } from "@/lib/core/util";

export async function syncProductSearchDocuments(
  payload: Payload,
  productId: number,
  req?: PayloadRequest,
): Promise<void> {
  const [arDoc, enDoc] = await Promise.all([
    payload
      .findByID({
        collection: "products",
        id: String(productId),
        locale: "ar",
        depth: 0,
        overrideAccess: true,
        ...(req ? { req } : {}),
      })
      .catch(() => null),
    payload
      .findByID({
        collection: "products",
        id: String(productId),
        locale: "en",
        depth: 0,
        overrideAccess: true,
        ...(req ? { req } : {}),
      })
      .catch(() => null),
  ]);

  const rows: Array<{ locale: "ar" | "en"; title: string; description: string }> = [];

  if (arDoc) {
    const t = String((arDoc as any).title ?? "").trim();
    const d = extractRichTextText((arDoc as any).description);
    if (t) rows.push({ locale: "ar", title: t, description: d });
  }
  if (enDoc) {
    const t = String((enDoc as any).title ?? "").trim();
    const d = extractRichTextText((enDoc as any).description);
    if (t) rows.push({ locale: "en", title: t, description: d });
  }

  for (const row of rows) {
    await payload.db.drizzle.execute(sql`
      INSERT INTO product_search_documents (
        product_id,
        locale,
        normalized_title,
        alt_title,
        normalized_description,
        search_vector,
        updated_at
      )
      VALUES (
        ${productId},
        ${row.locale},
        normalize_arabic_base(${row.title}),
        CASE WHEN ${row.locale} = 'ar' THEN normalize_arabic_alt(${row.title}) ELSE NULL END,
        normalize_arabic_base(${row.description}),
        to_tsvector('simple', normalize_arabic_base(${row.title} || ' ' || ${row.description})),
        NOW()
      )
      ON CONFLICT (product_id, locale) DO UPDATE SET
        normalized_title = EXCLUDED.normalized_title,
        alt_title = EXCLUDED.alt_title,
        normalized_description = EXCLUDED.normalized_description,
        search_vector = EXCLUDED.search_vector,
        updated_at = NOW()
    `);
  }
}
