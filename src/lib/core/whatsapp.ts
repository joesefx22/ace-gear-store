import type { SupportedLocale } from "@/lib/core/constants";

import { formatMoney, parseMinorUnits } from "@/lib/core/money";
import { publicEnv } from "@/lib/env/public";

export function normalizeEgyptPhoneForWhatsApp(rawPhone: string): string | null {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("01") && digits.length === 11) return `20${digits.slice(1)}`;
  if (digits.startsWith("1") && digits.length === 10) return `20${digits}`;
  if (digits.length >= 7 && digits.length <= 15) return digits;
  return null;
}

export function isValidEgyptianPhone(phone: string): boolean {
  const digits = (phone || "").replace(/\D/g, "");
  return (
    (digits.length === 11 && digits.startsWith("01")) ||
    (digits.length === 10 && digits.startsWith("1")) ||
    (digits.length === 12 && digits.startsWith("201"))
  );
}

export function buildStoreOrderWhatsAppLink(params: {
  orderId: number | string;
  totalMinor: bigint | number | string;
  productTitle?: string;
  variantLabel?: string | null;
  locale?: SupportedLocale;
}): string | null {
  const storePhone = normalizeEgyptPhoneForWhatsApp(publicEnv.WHATSAPP_NUMBER);
  if (!storePhone) return null;
  const locale = params.locale ?? "ar";
  const formattedTotal = formatMoney(
    parseMinorUnits(params.totalMinor),
    locale === "en" ? "en-US" : "ar-EG",
  );

  const lines =
    locale === "en"
      ? [
          `Hello ${publicEnv.SITE_NAME},`,
          `I placed order #${params.orderId}.`,
          params.productTitle
            ? `Item: ${params.productTitle}${params.variantLabel ? ` (${params.variantLabel})` : ""}`
            : null,
          `Total: ${formattedTotal}`,
          "I would like to confirm delivery & payment details.",
        ]
      : [
          `مرحباً ${publicEnv.SITE_NAME} 👋`,
          `لقد قمت بتسجيل طلب رقم #${params.orderId}`,
          params.productTitle
            ? `المنتج: ${params.productTitle}${params.variantLabel ? ` (${params.variantLabel})` : ""}`
            : null,
          `الإجمالي: ${formattedTotal}`,
          "أريد تأكيد تفاصيل الدفع والتوصيل.",
        ];

  return `https://wa.me/${storePhone}?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
}

export function buildAdminToCustomerWhatsAppLink(params: {
  customerPhone: string;
  customerName: string;
  orderId: number | string;
  totalMinor: bigint | number | string;
  itemCount: number;
}): string | null {
  const phone = normalizeEgyptPhoneForWhatsApp(params.customerPhone);
  if (!phone) return null;
  const formattedTotal = formatMoney(parseMinorUnits(params.totalMinor), "ar-EG");
  const message = [
    `مرحباً ${params.customerName} 👋`,
    "",
    `نتواصل معك من ${publicEnv.SITE_NAME} بخصوص طلبك رقم #${params.orderId}`,
    `عدد المنتجات: ${params.itemCount}`,
    `الإجمالي: ${formattedTotal}`,
    "",
    "برجاء تأكيد العنوان وموعد التوصيل المناسب لك.",
  ].join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
