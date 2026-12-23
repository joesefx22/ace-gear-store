import { sql } from "@payloadcms/db-postgres/drizzle";
import { NextResponse } from "next/server";
import { getPayload } from "payload";

import configPromise from "@payload-config";

import type { AdminStatsDTO } from "@/lib/core/types";

import { requireAdmin } from "@/lib/auth/get-current-user";
import { parseMinorUnits, serializeMinor } from "@/lib/core/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedStats: AdminStatsDTO | null = null;
let cachedAt = 0;
const STATS_TTL_MS = 30_000;

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
  } catch (err: any) {
    return NextResponse.json(
      { message: err?.message === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
      { status: err?.statusCode ?? 403 },
    );
  }

  const url = new URL(req.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";

  if (!forceRefresh && cachedStats && Date.now() - cachedAt < STATS_TTL_MS) {
    return NextResponse.json(cachedStats);
  }

  const payload = await getPayload({ config: configPromise });

  const [urgentRes, kpiRes, inventoryRes, recentRes] = await Promise.all([
    payload.db.drizzle.execute(sql`
      SELECT
        (SELECT COUNT(*)::int FROM orders WHERE status = 'pending_confirmation') AS pending_orders,
        (SELECT COUNT(*)::int FROM orders WHERE status = 'exception') AS exception_orders,
        (SELECT COUNT(*)::int FROM instapay_proofs WHERE status = 'awaiting_verification') AS pending_instapay,
        (SELECT COUNT(*)::int FROM sell_requests WHERE status IN ('submitted', 'under_review', 'item_received')) AS pending_sell_requests,
        (SELECT COUNT(*)::int FROM return_requests WHERE status IN ('requested', 'item_received')) AS pending_returns
    `),
    payload.db.drizzle.execute(sql`
      SELECT
        COUNT(o.id)::int AS orders_last_30,
        COALESCE(SUM(p.captured_amount_minor - p.refunded_amount_minor), 0)::bigint AS net_revenue_last_30_minor
      FROM orders o
      JOIN payments p ON p.order_id = o.id
      WHERE o.created_at >= NOW() - INTERVAL '30 days'
        AND o.status <> 'cancelled'
    `),
    payload.db.drizzle.execute(sql`
      WITH stock_units AS (
        SELECT available, price_minor, cost_price_minor
          FROM products
         WHERE _status = 'published' AND COALESCE(enable_variants, false) = false
        UNION ALL
        SELECT v.available, v.price_minor, v.cost_price_minor
          FROM variants v
          JOIN products p ON p.id = v.product_id
         WHERE p._status = 'published' AND COALESCE(p.enable_variants, false) = true
      )
      SELECT
        COUNT(*) FILTER (WHERE available > 0 AND available < 3)::int AS low_stock_count,
        COALESCE(SUM(COALESCE(cost_price_minor, 0) * available) FILTER (WHERE available > 0), 0)::bigint AS inventory_cost_minor,
        COALESCE(SUM(price_minor * available) FILTER (WHERE available > 0), 0)::bigint AS inventory_retail_minor
      FROM stock_units
    `),
    payload.db.drizzle.execute(sql`
      SELECT
        o.id,
        o.customer_name,
        o.customer_phone,
        o.total_minor,
        o.status,
        o.fulfillment_status,
        o.payment_method,
        COALESCE(p.status, 'unpaid') AS payment_status,
        o.created_at,
        (SELECT COUNT(*)::int FROM orders_items oi WHERE oi._parent_id = o.id) AS item_count
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
      ORDER BY o.created_at DESC
      LIMIT 10
    `),
  ]);

  const u = (urgentRes.rows?.[0] ?? {}) as any;
  const k = (kpiRes.rows?.[0] ?? {}) as any;
  const inv = (inventoryRes.rows?.[0] ?? {}) as any;

  const revenueLast30 = parseMinorUnits(k.net_revenue_last_30_minor ?? 0, {
    allowNegative: true,
  });
  const ordersCount = Number(k.orders_last_30 ?? 0);
  const aovMinor =
    ordersCount > 0 && revenueLast30 > 0n
      ? revenueLast30 / BigInt(ordersCount)
      : 0n;

  const inventoryCost = parseMinorUnits(inv.inventory_cost_minor ?? 0);
  const inventoryRetail = parseMinorUnits(inv.inventory_retail_minor ?? 0);
  const potentialProfit =
    inventoryRetail > inventoryCost ? inventoryRetail - inventoryCost : 0n;

  const dto: AdminStatsDTO = {
    urgent: {
      pendingOrders: Number(u.pending_orders ?? 0),
      pendingInstaPay: Number(u.pending_instapay ?? 0),
      pendingSellRequests: Number(u.pending_sell_requests ?? 0),
      pendingReturns: Number(u.pending_returns ?? 0),
      lowStockCount: Number(inv.low_stock_count ?? 0),
      exceptionOrders: Number(u.exception_orders ?? 0),
    },
    kpis: {
      revenueLast30Minor: serializeMinor(revenueLast30 < 0n ? 0n : revenueLast30),
      ordersLast30Count: ordersCount,
      aovLast30Minor: serializeMinor(aovMinor),
      inventoryCostMinor: serializeMinor(inventoryCost),
      inventoryRetailMinor: serializeMinor(inventoryRetail),
      potentialProfitMinor: serializeMinor(potentialProfit),
    },
    recentOrders: (recentRes.rows ?? []).map((r: any) => ({
      id: Number(r.id),
      customerName: String(r.customer_name ?? ""),
      customerPhone: String(r.customer_phone ?? ""),
      totalMinor: serializeMinor(parseMinorUnits(r.total_minor ?? 0)),
      status: r.status,
      fulfillmentStatus: r.fulfillment_status,
      paymentMethod: r.payment_method,
      paymentStatus: r.payment_status,
      itemCount: Number(r.item_count ?? 0),
      createdAt: String(r.created_at),
    })),
  };

  cachedStats = dto;
  cachedAt = Date.now();

  return NextResponse.json(dto);
}
