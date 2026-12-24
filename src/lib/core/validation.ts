import { z } from "zod";

import {
  CONDITION_GRADES,
  PRODUCT_CONDITIONS,
  PRODUCT_TYPES,
  SPORT_TYPES,
  SUPPORTED_LOCALES,
} from "@/lib/core/constants";

export const egyptPhoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+?20)?0?1[0-9]{9}$|^\+?[0-9]{7,15}$/, "Invalid phone number");

export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: egyptPhoneSchema,
  governorateCode: z.string().trim().min(2).max(16),
  addressLine1: z.string().trim().min(5).max(300),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const checkoutRequestSchema = z.object({
  cartId: z.coerce.number().int().positive(),
  paymentMethod: z.enum(["cod", "instapay", "paymob"]),
  locale: z.enum(SUPPORTED_LOCALES).default("ar"),
  customerEmail: z.string().trim().email().optional(),
  shippingAddress: shippingAddressSchema,
});

export const quickOrderRequestSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  paymentMethod: z.enum(["cod", "instapay"]).default("cod"),
  locale: z.enum(SUPPORTED_LOCALES).default("ar"),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: egyptPhoneSchema,
  customerEmail: z.string().trim().email().optional(),
  governorateCode: z.string().trim().min(2).max(16).default("CAI"),
  addressLine1: z.string().trim().min(3).max(300).default("يتم تأكيد العنوان عبر واتساب"),
});

export const paymobInitiateRequestSchema = z.object({
  orderId: z.coerce.number().int().positive(),
});

export const paymobCallbackEnvelopeSchema = z.object({
  type: z.string(),
  obj: z.record(z.unknown()),
  hmac: z.string().optional(),
});

export const paymobTransactionObjSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  success: z.boolean(),
  pending: z.boolean().optional().default(false),
  is_auth: z.boolean().optional().default(false),
  is_capture: z.boolean().optional().default(false),
  is_captured: z.boolean().optional().default(false),
  is_standalone_payment: z.boolean().optional().default(true),
  captured_amount: z.coerce.number().int().nonnegative().optional(),
  amount_cents: z.coerce.number().int().nonnegative(),
  is_refunded: z.boolean().optional().default(false),
  refunded_amount_cents: z.coerce.number().int().nonnegative().optional().default(0),
  is_voided: z.boolean().optional().default(false),
  currency: z.string().min(3),
  order: z.object({
    id: z.union([z.string(), z.number()]).transform(String),
    merchant_order_id: z.string().min(1).optional(),
  }),
});

export const instaPayProofSubmitSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  transferReference: z.string().trim().min(3).max(120),
  senderHandle: z.string().trim().max(120).optional(),
  claimedAmountMinor: z.union([z.string(), z.number()]),
  guestToken: z.string().trim().min(32).max(128).optional(),
});

export const sellRequestCreateSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    brandId: z.coerce.number().int().positive().nullable().optional(),
    customBrandText: z.string().trim().max(80).optional(),
    sportType: z.enum(SPORT_TYPES),
    productType: z.enum(PRODUCT_TYPES),
    condition: z.enum(PRODUCT_CONDITIONS),
    conditionGrade: z.enum(CONDITION_GRADES).optional(),
    phone: egyptPhoneSchema,
    description: z.string().trim().min(10).max(2000),
    askingPriceMinor: z.union([z.string(), z.number()]),
    privateMediaIds: z.array(z.coerce.number().int().positive()).min(5).max(10),
  })
  .superRefine((data, ctx) => {
    if (data.condition === "used" && !data.conditionGrade) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["conditionGrade"],
        message: "Condition grade is required for used equipment",
      });
    }
    if (!data.brandId && !data.customBrandText?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["brandId"],
        message: "Either brandId or customBrandText is required",
      });
    }
  });

export const returnRequestCreateSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  reason: z.string().trim().min(10).max(1500),
  items: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
      }),
    )
    .min(1),
});

export const codSettlementBatchSchema = z.object({
  provider: z.enum(["manual", "jt", "bosta"]),
  batchReference: z.string().trim().min(3).max(120),
  bankStatementRef: z.string().trim().min(3).max(120),
  settledAt: z.string().datetime().optional(),
  receivedTotalMinor: z.union([z.string(), z.number()]),
  shipments: z
    .array(
      z.object({
        shipmentId: z.coerce.number().int().positive(),
        settledAmountMinor: z.union([z.string(), z.number()]),
      }),
    )
    .min(1),
});

export const reviewCreateSchema = z.object({
  productId: z.coerce.number().int().positive(),
  title: z.string().trim().min(5).max(80),
  body: z.string().trim().min(10).max(1000),
  rating: z.coerce.number().int().min(1).max(5),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message,
    )
    .join("; ");
}
