import type { SupportedLocale } from "@/lib/core/constants";
import type { MinorAmount } from "@/lib/core/money";

export type ShippingAddress = {
  fullName: string;
  phone: string;
  governorateCode: string;
  addressLine1: string;
  addressLine2?: string | null;
  city?: string | null;
  country: "EG";
};

export type ShippingRateQuote = {
  governorateCode: string;
  governorateName: string;
  feeMinor: MinorAmount;
  freeShippingApplied: boolean;
  estimatedDays: string;
};

export type CreateShipmentInput = {
  orderId: string;
  address: ShippingAddress;
  codAmountMinor?: MinorAmount;
  weightKg?: number;
  packageDescription?: string;
};

export type CreateShipmentResult = {
  trackingNumber: string;
  providerReference: string;
  labelUrl?: string;
};

export type ShipmentStatus =
  | "pending"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "returned"
  | "cancelled";

export interface ShippingProvider {
  readonly name: string;
  getAllRates?(locale: SupportedLocale): Promise<ShippingRateQuote[]>;
  calculateRate?(params: {
    governorateCode: string;
    subtotalMinor: MinorAmount;
    locale?: SupportedLocale;
  }): Promise<ShippingRateQuote>;
  createShipment(input: CreateShipmentInput): Promise<CreateShipmentResult>;
  cancelShipment(providerReference: string): Promise<void>;
  getStatus(providerReference: string): Promise<ShipmentStatus>;
}
