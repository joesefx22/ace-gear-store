import type {
  BrandDTO,
  MediaAssetDTO,
  ProductCardDTO,
  ProductDetailDTO,
  VariantOptionDTO,
} from "@/lib/core/types";

import { parseMinorUnits, serializeMinor } from "@/lib/core/money";
import { resolveMediaUrl } from "@/lib/core/util";

export function toMediaDTO(raw: any): MediaAssetDTO | null {
  if (!raw || typeof raw !== "object" || !raw.url) return null;
  return {
    id: Number(raw.id),
    url: resolveMediaUrl(raw),
    alt: String(raw.alt ?? ""),
    width: raw.width ?? null,
    height: raw.height ?? null,
    mimeType: raw.mimeType ?? null,
  };
}

export function toBrandDTO(raw: any): BrandDTO | null {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: Number(raw.id),
    slug: String(raw.slug ?? ""),
    canonicalName: String(raw.canonicalName ?? ""),
    displayName: String(raw.displayName ?? raw.canonicalName ?? ""),
    logo: toMediaDTO(raw.logo),
  };
}

export function computeAvailableFromQuad(record: {
  onHand?: number | null;
  reserved?: number | null;
  quarantined?: number | null;
  available?: number | null;
}): number {
  if (typeof record.available === "number") return Math.max(0, record.available);
  return Math.max(
    0,
    Number(record.onHand ?? 0) -
      Number(record.reserved ?? 0) -
      Number(record.quarantined ?? 0),
  );
}

export function toProductCardDTO(raw: any, variantAvailableSum?: number): ProductCardDTO {
  const gallery = Array.isArray(raw.gallery) ? raw.gallery : [];
  const primaryFromGallery =
    gallery.find((g: any) => g?.isPrimary)?.media ?? gallery[0]?.media ?? null;
  const enableVariants = Boolean(raw.enableVariants);
  const available = enableVariants
    ? Math.max(0, Number(variantAvailableSum ?? 0))
    : computeAvailableFromQuad(raw);

  return {
    id: Number(raw.id),
    slug: String(raw.slug),
    title: String(raw.title ?? ""),
    brand: toBrandDTO(raw.brand),
    sportType: raw.sportType ?? "general",
    productType: raw.productType ?? "accessory",
    condition: raw.condition ?? "new",
    conditionGrade: raw.conditionGrade ?? null,
    enableVariants,
    priceMinor: serializeMinor(parseMinorUnits(raw.priceMinor ?? 0)),
    originalPriceMinor:
      raw.originalPriceMinor !== null && raw.originalPriceMinor !== undefined
        ? serializeMinor(parseMinorUnits(raw.originalPriceMinor))
        : null,
    available,
    primaryImage: toMediaDTO(raw.primaryImage) ?? toMediaDTO(primaryFromGallery),
    has3DModel: Boolean(raw.glbModel),
    glbModelUrl: toMediaDTO(raw.glbModel)?.url ?? null,
    specs: raw.specs ? { ...raw.specs } : null,
  };
}

export function buildVariantGroups(
  combined: { variants: any[]; variantTypes: any[]; options: any[] } | null,
): {
  variantGroups: ProductDetailDTO["variantGroups"];
  priceRangeMinor: { min: string; max: string };
  totalVariantAvailable: number;
} {
  if (!combined || !combined.variants.length) {
    return {
      variantGroups: [],
      priceRangeMinor: { min: "0", max: "0" },
      totalVariantAvailable: 0,
    };
  }
  let totalVariantAvailable = 0;
  const allPrices: bigint[] = [];

  const variantGroups = combined.variantTypes
    .map((type: any) => {
      const typeId = String(type.id);
      const options: VariantOptionDTO[] = combined.options
        .filter((o: any) => String(o.variantType) === typeId)
        .map((o: any): VariantOptionDTO | null => {
          const variant = combined.variants.find(
            (v: any) =>
              Array.isArray(v.options) &&
              v.options.some((optId: any) => String(optId) === String(o.id)),
          );
          if (!variant) return null;
          const price = parseMinorUnits(variant.priceMinor ?? 0);
          allPrices.push(price);
          const avail = computeAvailableFromQuad(variant);
          totalVariantAvailable += avail;
          return {
            id: Number(variant.id),
            sku: String(variant.sku ?? ""),
            label: String(o.label ?? ""),
            priceMinor: serializeMinor(price),
            originalPriceMinor:
              variant.originalPriceMinor !== null && variant.originalPriceMinor !== undefined
                ? serializeMinor(parseMinorUnits(variant.originalPriceMinor))
                : null,
            available: avail,
          };
        })
        .filter((x): x is VariantOptionDTO => x !== null)
        .sort((a, b) => Number(BigInt(a.priceMinor) - BigInt(b.priceMinor)));

      if (!options.length) return null;
      return { typeId, typeLabel: String(type.label ?? ""), options };
    })
    .filter((g): g is NonNullable<typeof g> => g !== null);

  allPrices.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return {
    variantGroups,
    priceRangeMinor: allPrices.length
      ? {
          min: serializeMinor(allPrices[0]),
          max: serializeMinor(allPrices[allPrices.length - 1]),
        }
      : { min: "0", max: "0" },
    totalVariantAvailable,
  };
}

export function getCartTotalQuantity(
  items: ReadonlyArray<{ quantity?: number | null }> | null | undefined,
): number {
  if (!items?.length) return 0;
  return items.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0);
}
