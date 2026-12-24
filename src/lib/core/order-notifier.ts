import "server-only";

import type { Payload } from "payload";

import { logger } from "@/lib/core/logger";
import { formatMoney, parseMinorUnits } from "@/lib/core/money";
import { publicEnv } from "@/lib/env/public";
import { getServerEnv } from "@/lib/env/server";

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type NotifiableOrder = {
  id: number | string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  totalMinor: number | string | bigint;
  localeAtOrder?: "ar" | "en";
  items?: Array<{
    quantity: number;
    lineTotalMinor: number | string | bigint;
    productSnapshot?: { titleAr?: string; titleEn?: string; variantLabel?: string | null };
  }>;
};

export class OrderNotifier {
  constructor(private readonly payload: Payload) {}

  async send(order: NotifiableOrder): Promise<void> {
    await Promise.allSettled([
      this.sendCustomerEmail(order),
      this.sendAdminEmail(order),
      this.sendAdminCallmebot(order),
    ]);
  }

  private async sendCustomerEmail(order: NotifiableOrder): Promise<void> {
    if (!order.customerEmail) return;
    const isEn = order.localeAtOrder === "en";
    const loc = isEn ? "en-US" : "ar-EG";
    const safeOrderId = escapeHtml(order.id);
    const rows = (order.items ?? [])
      .map((item) => {
        const snap = item.productSnapshot ?? {};
        const rawTitle = isEn
          ? snap.titleEn || snap.titleAr || "Product"
          : snap.titleAr || snap.titleEn || "منتج";
        const safeTitle = escapeHtml(rawTitle);
        const safeVariant = snap.variantLabel ? ` (${escapeHtml(snap.variantLabel)})` : "";
        const safeQty = escapeHtml(item.quantity);
        const safeTotal = escapeHtml(formatMoney(parseMinorUnits(item.lineTotalMinor), loc));
        return `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${safeTitle}${safeVariant}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">${safeQty}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:end;">${safeTotal}</td></tr>`;
      })
      .join("");
    try {
      await this.payload.sendEmail({
        to: order.customerEmail,
        subject: isEn
          ? `${publicEnv.SITE_NAME} — Order #${order.id}`
          : `${publicEnv.SITE_NAME} — تأكيد الطلب #${order.id}`,
        html: `<div dir="${isEn ? "ltr" : "rtl"}" style="font-family:sans-serif;max-width:600px;margin:auto;padding:16px;"><h2>#${safeOrderId}</h2><table style="width:100%;border-collapse:collapse;"><tbody>${rows}</tbody></table><p><strong>${escapeHtml(formatMoney(parseMinorUnits(order.totalMinor), loc))}</strong></p></div>`,
      });
    } catch (err) {
      logger.error({ err, orderId: order.id }, "Customer email failed");
    }
  }

  private async sendAdminEmail(order: NotifiableOrder): Promise<void> {
    if (!publicEnv.CONTACT_EMAIL) return;
    const safeId = escapeHtml(order.id);
    const safeName = escapeHtml(order.customerName);
    const safePhone = escapeHtml(order.customerPhone);
    const safeTotal = escapeHtml(formatMoney(parseMinorUnits(order.totalMinor), "ar-EG"));
    const adminHref = escapeHtml(`${publicEnv.BASE_URL.replace(/\/+$/, "")}/admin/collections/orders/${order.id}`);
    try {
      await this.payload.sendEmail({
        to: publicEnv.CONTACT_EMAIL,
        subject: `طلب جديد #${order.id} — ${order.customerName}`,
        html: `<div dir="rtl" style="font-family:sans-serif;padding:16px;"><h2>طلب جديد #${safeId}</h2><p>${safeName} — ${safePhone}</p><p>${safeTotal}</p><a href="${adminHref}">فتح الطلب</a></div>`,
      });
    } catch (err) {
      logger.error({ err, orderId: order.id }, "Admin email failed");
    }
  }

  private async sendAdminCallmebot(order: NotifiableOrder): Promise<void> {
    const env = getServerEnv();
    if (!env.WHATSAPP_NUMBER_ADMIN || !env.CALLMEBOT_API_KEY) return;
    const msg = [
      `طلب جديد #${order.id}`,
      `${order.customerName} (${order.customerPhone})`,
      formatMoney(parseMinorUnits(order.totalMinor), "ar-EG"),
    ].join("\n");
    try {
      await fetch(
        `https://api.callmebot.com/whatsapp.php?phone=${env.WHATSAPP_NUMBER_ADMIN}&text=${encodeURIComponent(msg)}&apikey=${env.CALLMEBOT_API_KEY}`,
        { signal: AbortSignal.timeout(8_000) },
      );
    } catch (err) {
      logger.error({ err, orderId: order.id }, "CallMeBot failed");
    }
  }
}
