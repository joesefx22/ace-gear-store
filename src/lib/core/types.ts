import type {
  ConditionGrade,
  ProductCondition,
  ProductTypeCode,
  SportType,
  SupportedLocale,
} from "@/lib/core/constants";
import type {
  FulfillmentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/core/state-machines";

export type MediaAssetDTO = {
  id: number;
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
  mimeType?: string | null;
};

export type BrandDTO = {
  id: number;
  slug: string;
  canonicalName: string;
  displayName: string;
  logo?: MediaAssetDTO | null;
};

export type ProductSpecsDTO = {
  weightGrams?: number | null;
  balance?: string | null;
  shape?: string | null;
  surface?: string | null;
  core?: string | null;
  thicknessMm?: number | null;
  headSizeCm2?: number | null;
  lengthCm?: number | null;
  stringPattern?: string | null;
  courtType?: string | null;
  notes?: string | null;
};

export type ProductCardDTO = {
  id: number;
  slug: string;
  title: string;
  brand: BrandDTO | null;
  sportType: SportType;
  productType: ProductTypeCode;
  condition: ProductCondition;
  conditionGrade: ConditionGrade | null;
  enableVariants: boolean;
  priceMinor: string;
  originalPriceMinor: string | null;
  available: number;
  primaryImage: MediaAssetDTO | null;
  has3DModel?: boolean;
  glbModelUrl?: string | null;
  specs?: ProductSpecsDTO | null;
};

export type VariantOptionDTO = {
  id: number;
  sku: string;
  label: string;
  priceMinor: string;
  originalPriceMinor: string | null;
  available: number;
};

export type ProductDetailDTO = ProductCardDTO & {
  description: unknown;
  conditionNotes: string | null;
  specs: ProductSpecsDTO | null;
  gallery: Array<{ media: MediaAssetDTO; isPrimary: boolean }>;
  glbModelUrl: string | null;
  faqs: Array<{ question: string; answer: string }>;
  variantGroups: Array<{
    typeId: string;
    typeLabel: string;
    options: VariantOptionDTO[];
  }>;
  priceRangeMinor: { min: string; max: string };
  relatedProducts: ProductCardDTO[];
  reviews: Array<{
    id: number;
    authorName: string;
    title: string;
    body: string;
    rating: number;
    createdAt: string;
  }>;
  updatedAt: string;
};

export type OrderItemSnapshot = {
  productId: number;
  variantId: number | null;
  sku: string | null;
  titleAr: string;
  titleEn: string;
  brandCanonical: string;
  variantLabel: string | null;
  condition: ProductCondition;
  conditionGrade: ConditionGrade | null;
  imageUrl: string | null;
  mediaAssetId: number | null;
};

export type ShippingAddressSnapshot = {
  fullName: string;
  phone: string;
  governorateCode: string;
  governorateName: string;
  addressLine1: string;
  addressLine2?: string | null;
  city?: string | null;
  country: "EG";
  notes?: string | null;
};

export type OrderSummaryDTO = {
  id: number;
  status: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  localeAtOrder: SupportedLocale;
  subtotalMinor: string;
  shippingFeeMinor: string;
  discountMinor: string;
  taxMinor: string;
  totalMinor: string;
  createdAt: string;
  items: Array<{
    id: string;
    quantity: number;
    unitPriceMinor: string;
    lineTotalMinor: string;
    snapshot: OrderItemSnapshot;
  }>;
  shippingAddress: ShippingAddressSnapshot;
};

export type AdminStatsDTO = {
  urgent: {
    pendingOrders: number;
    pendingInstaPay: number;
    pendingSellRequests: number;
    pendingReturns: number;
    lowStockCount: number;
    exceptionOrders: number;
  };
  kpis: {
    revenueLast30Minor: string;
    ordersLast30Count: number;
    aovLast30Minor: string;
    inventoryCostMinor: string;
    inventoryRetailMinor: string;
    potentialProfitMinor: string;
  };
  recentOrders: Array<{
    id: number;
    customerName: string;
    customerPhone: string;
    totalMinor: string;
    status: OrderStatus;
    fulfillmentStatus: FulfillmentStatus;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    itemCount: number;
    createdAt: string;
  }>;
};
