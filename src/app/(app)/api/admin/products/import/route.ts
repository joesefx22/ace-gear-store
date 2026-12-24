import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import { requireAdmin } from "@/lib/auth/get-current-user";
import {
  CONDITION_GRADES,
  PRODUCT_CONDITIONS,
  PRODUCT_TYPES,
  SPORT_TYPES,
} from "@/lib/core/constants";
import {
  toMinorFromMajorString,
  toSafePaymobCents,
} from "@/lib/core/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_IMPORT_ROWS = 250;
const MAX_CSV_BYTES = 2 * 1024 * 1024;
const BATCH_SIZE = 25;

function parseRfc4180Csv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }

  return rows;
}

function textToRichText(text: string) {
  return {
    root: {
      type: "root",
      format: "",
      indent: 0,
      version: 1,
      direction: null,
      children: text.split(/\n+/).map((line) => ({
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
            text: line,
            type: "text",
            style: "",
            detail: 0,
            format: 0,
            version: 1,
          },
        ],
      })),
    },
  };
}

type ImportRowOutcome = {
  row: number;
  success: boolean;
  id?: number;
  title?: string;
  error?: string;
};

export async function POST(req: Request) {
  try {
    await requireAdmin(req);
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
      { status: err?.statusCode ?? 403 },
    );
  }

  const url = new URL(req.url);
  const dryRun = url.searchParams.get("dryRun") === "1";

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { message: "Expected multipart/form-data" },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "No CSV file uploaded" }, { status: 400 });
  }
  if (file.size > MAX_CSV_BYTES) {
    return NextResponse.json({ message: "CSV file exceeds 2MB maximum size limit" }, { status: 413 });
  }

  const matrix = parseRfc4180Csv(await file.text());
  if (matrix.length < 2) {
    return NextResponse.json(
      { message: "CSV must include a header row and at least one data row" },
      { status: 400 },
    );
  }

  const headers = matrix[0];
  const dataRows = matrix.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? "";
    });
    return obj;
  });

  if (dataRows.length > MAX_IMPORT_ROWS) {
    return NextResponse.json(
      { message: `Maximum ${MAX_IMPORT_ROWS} rows per CSV import` },
      { status: 400 },
    );
  }

  const payload = await getPayload({ config: configPromise });

  const brandsRes = await payload.find({
    collection: "brands",
    limit: 200,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  });
  const brandByKey = new Map<string, number>();
  for (const b of brandsRes.docs as any[]) {
    if (b.slug) brandByKey.set(String(b.slug).toLowerCase(), Number(b.id));
    if (b.canonicalName) {
      brandByKey.set(String(b.canonicalName).toLowerCase(), Number(b.id));
    }
  }

  const results: ImportRowOutcome[] = [];

  for (let start = 0; start < dataRows.length; start += BATCH_SIZE) {
    const chunk = dataRows.slice(start, start + BATCH_SIZE);

    for (let offset = 0; offset < chunk.length; offset++) {
      const row = chunk[offset];
      const rowNum = start + offset + 2;

      try {
        const titleAr = row.titleAr || row.title;
        if (!titleAr) throw new Error("titleAr (or title) is required");

        const brandKey = (row.brandSlug || row.brand || "").toLowerCase();
        const brandId = brandByKey.get(brandKey);
        if (!brandId) {
          throw new Error(
            `Unknown brand "${row.brandSlug || row.brand}" — create it in Brands first`,
          );
        }

        const sportType = (row.sportType || "padel").toLowerCase();
        if (!(SPORT_TYPES as readonly string[]).includes(sportType)) {
          throw new Error(`Invalid sportType "${sportType}"`);
        }

        const productType = (row.productType || "racket").toLowerCase();
        if (!(PRODUCT_TYPES as readonly string[]).includes(productType)) {
          throw new Error(`Invalid productType "${productType}"`);
        }

        const condition = (row.condition || "new").toLowerCase();
        if (!(PRODUCT_CONDITIONS as readonly string[]).includes(condition)) {
          throw new Error(`Invalid condition "${condition}"`);
        }

        const conditionGrade = row.conditionGrade?.toLowerCase() || undefined;
        if (condition === "used") {
          if (
            !conditionGrade ||
            !(CONDITION_GRADES as readonly string[]).includes(conditionGrade)
          ) {
            throw new Error("conditionGrade is required for used products");
          }
        }

        const priceMinor = toMinorFromMajorString(row.priceEGP || row.priceInEGP || "");
        if (priceMinor <= 0n) throw new Error("priceEGP must be > 0");

        const originalPriceMinor = row.originalPriceEGP
          ? toMinorFromMajorString(row.originalPriceEGP)
          : null;
        if (originalPriceMinor !== null && originalPriceMinor <= priceMinor) {
          throw new Error("originalPriceEGP must be greater than priceEGP");
        }

        const costPriceMinor = row.costPriceEGP
          ? toMinorFromMajorString(row.costPriceEGP)
          : null;

        const onHand = Number(row.onHand ?? row.inventory ?? 0);
        if (!Number.isSafeInteger(onHand) || onHand < 0) {
          throw new Error("onHand must be a non-negative integer");
        }

        if (dryRun) {
          results.push({ row: rowNum, success: true, title: titleAr });
          continue;
        }

        const mediaId = Number(row.mediaAssetId || row.imageId || 0);
        const created = await payload.create({
          collection: "products",
          locale: "ar",
          overrideAccess: true,
          data: {
            title: titleAr,
            brand: brandId,
            sportType,
            productType,
            condition,
            ...(conditionGrade ? { conditionGrade } : {}),
            ...(row.conditionNotesAr ? { conditionNotes: row.conditionNotesAr } : {}),
            enableVariants: false,
            priceMinor: toSafePaymobCents(priceMinor),
            ...(originalPriceMinor !== null
              ? { originalPriceMinor: toSafePaymobCents(originalPriceMinor) }
              : {}),
            ...(costPriceMinor !== null
              ? { costPriceMinor: toSafePaymobCents(costPriceMinor) }
              : {}),
            onHand,
            reserved: 0,
            quarantined: 0,
            ...(mediaId > 0 ? { gallery: [{ media: mediaId, isPrimary: true }] } : {}),
            description: textToRichText(row.descriptionAr || row.description || titleAr),
            _status: "draft",
          } as any,
        });

        if (row.titleEn || row.descriptionEn) {
          await payload.update({
            collection: "products",
            id: created.id,
            locale: "en",
            overrideAccess: true,
            data: {
              title: row.titleEn || titleAr,
              description: textToRichText(row.descriptionEn || row.titleEn || titleAr),
            } as any,
          });
        }

        if (onHand > 0) {
          await payload.create({
            collection: "inventory-movements",
            overrideAccess: true,
            data: {
              product: Number(created.id),
              type: "arrival",
              deltaOnHand: onHand,
              deltaReserved: 0,
              deltaQuarantined: 0,
              idempotencyKey: `csv_import:prod:${created.id}:${randomUUID()}`,
              referenceType: "csv_import",
              referenceId: file.name,
              reason: "Initial CSV import stock",
            } as any,
          });
        }

        results.push({
          row: rowNum,
          success: true,
          id: Number(created.id),
          title: titleAr,
        });
      } catch (err) {
        results.push({
          row: rowNum,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }
  }

  const succeeded = results.filter((r) => r.success).length;
  return NextResponse.json({
    dryRun,
    total: results.length,
    succeeded,
    failed: results.length - succeeded,
    results,
  });
}
