import { sql } from "@payloadcms/db-postgres/drizzle";

export type DbTx = {
  execute: (query: unknown) => Promise<{
    rows?: any[];
    rowCount?: number;
  }>;
};

export type InventoryTarget = {
  productId: number;
  variantId?: number;
  quantity: number;
};

export class InsufficientStockError extends Error {
  public readonly statusCode = 409;
  constructor(public readonly target: InventoryTarget) {
    super(
      `Insufficient available stock for product #${target.productId}${
        target.variantId ? ` variant #${target.variantId}` : ""
      }`,
    );
    this.name = "InsufficientStockError";
  }
}

export class InvalidQuantityError extends Error {
  public readonly statusCode = 400;
  constructor(quantity: unknown) {
    super(`Invalid inventory quantity: ${String(quantity)}`);
    this.name = "InvalidQuantityError";
  }
}

export class VariantConsistencyError extends Error {
  public readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "VariantConsistencyError";
  }
}

function normalizePositiveInt(value: unknown): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new InvalidQuantityError(value);
  return n;
}

export function resolveAndSortTargets(items: ReadonlyArray<any>): InventoryTarget[] {
  const grouped = new Map<string, InventoryTarget>();
  for (const item of items ?? []) {
    const quantity = normalizePositiveInt(item?.quantity);
    const productId =
      typeof item?.product === "object" && item.product !== null
        ? Number(item.product.id)
        : Number(item?.product ?? item?.productId);
    const rawVariant = item?.variant ?? item?.variantId ?? 0;
    const variantId =
      typeof rawVariant === "object" && rawVariant !== null
        ? Number(rawVariant.id)
        : Number(rawVariant || 0);

    if (!Number.isSafeInteger(productId) || productId <= 0) {
      throw new VariantConsistencyError("INVALID_PRODUCT_ID");
    }
    if (variantId !== 0 && (!Number.isSafeInteger(variantId) || variantId <= 0)) {
      throw new VariantConsistencyError("INVALID_VARIANT_ID");
    }

    const key = `${productId}:${variantId}`;
    const existing = grouped.get(key);
    if (existing) existing.quantity += quantity;
    else grouped.set(key, { productId, variantId: variantId || undefined, quantity });
  }

  return [...grouped.values()].sort((a, b) => {
    const aIsVar = a.variantId ? 1 : 0;
    const bIsVar = b.variantId ? 1 : 0;
    if (aIsVar !== bIsVar) return aIsVar - bIsVar;
    return (a.variantId ?? a.productId) - (b.variantId ?? b.productId);
  });
}

async function assertTargetMatchesProductMode(tx: DbTx, target: InventoryTarget): Promise<void> {
  const prodRes = await tx.execute(
    sql`SELECT id, COALESCE(enable_variants, false) AS enable_variants FROM products WHERE id = ${target.productId}`,
  );
  const prod = prodRes.rows?.[0];
  if (!prod) throw new VariantConsistencyError(`Product #${target.productId} not found`);
  const usesVariants = Boolean(prod.enable_variants);
  if (usesVariants && !target.variantId) {
    throw new VariantConsistencyError(`Product #${target.productId} requires a variantId`);
  }
  if (!usesVariants && target.variantId) {
    throw new VariantConsistencyError(`Product #${target.productId} does not support variants`);
  }
  if (target.variantId) {
    const varRes = await tx.execute(
      sql`SELECT id FROM variants WHERE id = ${target.variantId} AND product_id = ${target.productId}`,
    );
    if (!varRes.rows?.[0]) {
      throw new VariantConsistencyError(
        `Variant #${target.variantId} does not belong to product #${target.productId}`,
      );
    }
  }
}

async function lockStockRow(tx: DbTx, target: InventoryTarget): Promise<void> {
  if (target.variantId) {
    await tx.execute(sql`SELECT id FROM variants WHERE id = ${target.variantId} FOR UPDATE`);
  } else {
    await tx.execute(sql`SELECT id FROM products WHERE id = ${target.productId} FOR UPDATE`);
  }
}

async function postMovement(
  tx: DbTx,
  params: {
    productId: number;
    variantId?: number | null;
    type:
      | "arrival"
      | "c2b_intake"
      | "quarantine_pass"
      | "reserve"
      | "release"
      | "expire"
      | "sale"
      | "return_intake"
      | "write_off"
      | "adjustment";
    deltaOnHand: number;
    deltaReserved: number;
    deltaQuarantined: number;
    idempotencyKey: string;
    referenceType: string;
    referenceId: string;
    reason?: string | null;
    createdById?: number | null;
  },
): Promise<boolean> {
  const res = await tx.execute(sql`
    INSERT INTO inventory_movements (
      product_id, variant_id, type, delta_on_hand, delta_reserved, delta_quarantined,
      idempotency_key, reference_type, reference_id, reason, created_by_id, created_at, updated_at
    )
    VALUES (
      ${params.productId}, ${params.variantId ?? null}, ${params.type},
      ${params.deltaOnHand}, ${params.deltaReserved}, ${params.deltaQuarantined},
      ${params.idempotencyKey}, ${params.referenceType}, ${params.referenceId},
      ${params.reason ?? null}, ${params.createdById ?? null}, NOW(), NOW()
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING id
  `);
  return Boolean(res.rows?.[0]);
}

export async function releaseOrderReservations(
  tx: DbTx,
  orderId: number,
  mode: "released" | "expired",
  createdById?: number | null,
): Promise<number> {
  const resRows = await tx.execute(sql`
    SELECT id, product_id, variant_id, quantity
      FROM inventory_reservations
     WHERE order_id = ${orderId} AND status = 'active'
     ORDER BY (CASE WHEN variant_id IS NULL THEN 0 ELSE 1 END), COALESCE(variant_id, product_id)
     FOR UPDATE
  `);
  const rows = resRows.rows ?? [];
  if (rows.length === 0) return 0;

  let releasedCount = 0;
  for (const row of rows) {
    const reservationId = Number(row.id);
    const productId = Number(row.product_id);
    const variantId = row.variant_id ? Number(row.variant_id) : null;
    const qty = normalizePositiveInt(row.quantity);

    await lockStockRow(tx, { productId, variantId: variantId ?? undefined, quantity: qty });

    const transitionRes =
      mode === "expired"
        ? await tx.execute(
            sql`UPDATE inventory_reservations SET status = 'expired', expired_at = NOW(), updated_at = NOW() WHERE id = ${reservationId} AND status = 'active' RETURNING id`,
          )
        : await tx.execute(
            sql`UPDATE inventory_reservations SET status = 'released', released_at = NOW(), updated_at = NOW() WHERE id = ${reservationId} AND status = 'active' RETURNING id`,
          );

    if (!transitionRes.rows?.[0]) continue;

    if (variantId) {
      await tx.execute(
        sql`UPDATE variants SET reserved = reserved - ${qty}, updated_at = NOW() WHERE id = ${variantId} AND reserved >= ${qty}`,
      );
    } else {
      await tx.execute(
        sql`UPDATE products SET reserved = reserved - ${qty}, updated_at = NOW() WHERE id = ${productId} AND reserved >= ${qty}`,
      );
    }

    await postMovement(tx, {
      productId,
      variantId,
      type: mode === "expired" ? "expire" : "release",
      deltaOnHand: 0,
      deltaReserved: -qty,
      deltaQuarantined: 0,
      idempotencyKey: `${mode}:res:${reservationId}`,
      referenceType: "order",
      referenceId: String(orderId),
      reason: mode === "expired" ? "reservation_expired" : "order_cancelled",
      createdById,
    });
    releasedCount += 1;
  }
  return releasedCount;
}

async function expireBlockingOrdersOnDemand(
  tx: DbTx,
  targets: InventoryTarget[],
  currentOrderId: number,
): Promise<void> {
  const blockingOrderIds = new Set<number>();
  for (const t of targets) {
    const expiredRes = t.variantId
      ? await tx.execute(sql`
          SELECT DISTINCT r.order_id
            FROM inventory_reservations r
            JOIN orders o ON o.id = r.order_id
            LEFT JOIN payments p ON p.order_id = o.id
           WHERE r.status = 'active' AND r.expires_at <= NOW() AND r.variant_id = ${t.variantId}
             AND r.order_id <> ${currentOrderId} AND o.status = 'pending_confirmation'
             AND COALESCE(p.captured_amount_minor, 0) = 0
        `)
      : await tx.execute(sql`
          SELECT DISTINCT r.order_id
            FROM inventory_reservations r
            JOIN orders o ON o.id = r.order_id
            LEFT JOIN payments p ON p.order_id = o.id
           WHERE r.status = 'active' AND r.expires_at <= NOW() AND r.product_id = ${t.productId}
             AND r.variant_id IS NULL AND r.order_id <> ${currentOrderId}
             AND o.status = 'pending_confirmation' AND COALESCE(p.captured_amount_minor, 0) = 0
        `);
    for (const row of expiredRes.rows ?? []) blockingOrderIds.add(Number(row.order_id));
  }

  for (const expiredOrderId of [...blockingOrderIds].sort((a, b) => a - b)) {
    const orderUpdate = await tx.execute(sql`
      UPDATE orders SET status = 'cancelled', cancellation_reason = 'reservation_expired', updated_at = NOW()
       WHERE id = ${expiredOrderId} AND status = 'pending_confirmation'
      RETURNING id
    `);
    if (orderUpdate.rows?.[0]) await releaseOrderReservations(tx, expiredOrderId, "expired");
  }
}

export async function reserveOrderInventory(
  tx: DbTx,
  items: ReadonlyArray<any>,
  orderId: number,
  expiresAt: Date,
  options: { createdById?: number | null; skipOnDemandExpiry?: boolean } = {},
): Promise<void> {
  const targets = resolveAndSortTargets(items);
  if (!targets.length) throw new VariantConsistencyError("NO_INVENTORY_TARGETS");

  for (const target of targets) await assertTargetMatchesProductMode(tx, target);
  if (!options.skipOnDemandExpiry) await expireBlockingOrdersOnDemand(tx, targets, orderId);

  for (const target of targets) {
    const updated = target.variantId
      ? await tx.execute(
          sql`UPDATE variants SET reserved = reserved + ${target.quantity}, updated_at = NOW() WHERE id = ${target.variantId} AND (on_hand - reserved - quarantined) >= ${target.quantity} RETURNING id`,
        )
      : await tx.execute(
          sql`UPDATE products SET reserved = reserved + ${target.quantity}, updated_at = NOW() WHERE id = ${target.productId} AND COALESCE(enable_variants, false) = false AND (on_hand - reserved - quarantined) >= ${target.quantity} RETURNING id`,
        );

    if (!updated.rows?.[0]) throw new InsufficientStockError(target);

    const resInsert = await tx.execute(sql`
      INSERT INTO inventory_reservations (order_id, product_id, variant_id, quantity, status, expires_at, created_at, updated_at)
      VALUES (${orderId}, ${target.productId}, ${target.variantId ?? null}, ${target.quantity}, 'active', ${expiresAt.toISOString()}, NOW(), NOW())
      RETURNING id
    `);
    const reservationId = Number(resInsert.rows?.[0]?.id);

    await postMovement(tx, {
      productId: target.productId,
      variantId: target.variantId ?? null,
      type: "reserve",
      deltaOnHand: 0,
      deltaReserved: target.quantity,
      deltaQuarantined: 0,
      idempotencyKey: `reserve:res:${reservationId}`,
      referenceType: "order",
      referenceId: String(orderId),
      reason: "checkout_reserve",
      createdById: options.createdById ?? null,
    });
  }
}

export async function convertOrderReservationsToSale(
  tx: DbTx,
  orderId: number,
  options: { createdById?: number | null; reason?: string } = {},
): Promise<number> {
  const resRows = await tx.execute(sql`
    SELECT id, product_id, variant_id, quantity
      FROM inventory_reservations
     WHERE order_id = ${orderId} AND status = 'active'
     ORDER BY (CASE WHEN variant_id IS NULL THEN 0 ELSE 1 END), COALESCE(variant_id, product_id)
     FOR UPDATE
  `);
  const rows = resRows.rows ?? [];
  if (rows.length === 0) return 0;

  let converted = 0;
  for (const row of rows) {
    const reservationId = Number(row.id);
    const productId = Number(row.product_id);
    const variantId = row.variant_id ? Number(row.variant_id) : null;
    const qty = normalizePositiveInt(row.quantity);

    await lockStockRow(tx, { productId, variantId: variantId ?? undefined, quantity: qty });
    const convRes = await tx.execute(sql`
      UPDATE inventory_reservations SET status = 'converted', converted_at = NOW(), updated_at = NOW()
       WHERE id = ${reservationId} AND status = 'active'
      RETURNING id
    `);
    if (!convRes.rows?.[0]) continue;

    if (variantId) {
      await tx.execute(
        sql`UPDATE variants SET on_hand = on_hand - ${qty}, reserved = reserved - ${qty}, updated_at = NOW() WHERE id = ${variantId} AND on_hand >= ${qty} AND reserved >= ${qty}`,
      );
    } else {
      await tx.execute(
        sql`UPDATE products SET on_hand = on_hand - ${qty}, reserved = reserved - ${qty}, updated_at = NOW() WHERE id = ${productId} AND on_hand >= ${qty} AND reserved >= ${qty}`,
      );
    }

    await postMovement(tx, {
      productId,
      variantId,
      type: "sale",
      deltaOnHand: -qty,
      deltaReserved: -qty,
      deltaQuarantined: 0,
      idempotencyKey: `sale:res:${reservationId}`,
      referenceType: "order",
      referenceId: String(orderId),
      reason: options.reason ?? "payment_captured",
      createdById: options.createdById ?? null,
    });
    converted += 1;
  }
  return converted;
}

export async function restoreConvertedOrderInventory(
  tx: DbTx,
  orderId: number,
  createdById?: number | null,
): Promise<number> {
  const resRows = await tx.execute(sql`
    SELECT id, product_id, variant_id, quantity
      FROM inventory_reservations
     WHERE order_id = ${orderId} AND status = 'converted'
     ORDER BY (CASE WHEN variant_id IS NULL THEN 0 ELSE 1 END), COALESCE(variant_id, product_id)
     FOR UPDATE
  `);
  const rows = resRows.rows ?? [];
  if (rows.length === 0) return 0;

  let restored = 0;
  for (const row of rows) {
    const reservationId = Number(row.id);
    const productId = Number(row.product_id);
    const variantId = row.variant_id ? Number(row.variant_id) : null;
    const qty = normalizePositiveInt(row.quantity);

    await lockStockRow(tx, { productId, variantId: variantId ?? undefined, quantity: qty });

    const claimed = await postMovement(tx, {
      productId,
      variantId,
      type: "adjustment",
      deltaOnHand: qty,
      deltaReserved: 0,
      deltaQuarantined: 0,
      idempotencyKey: `cancel_confirmed_restore:res:${reservationId}`,
      referenceType: "order",
      referenceId: String(orderId),
      reason: "confirmed_order_cancelled_before_ship",
      createdById,
    });

    if (!claimed) continue;

    if (variantId) {
      await tx.execute(
        sql`UPDATE variants SET on_hand = on_hand + ${qty}, updated_at = NOW() WHERE id = ${variantId}`,
      );
    } else {
      await tx.execute(
        sql`UPDATE products SET on_hand = on_hand + ${qty}, updated_at = NOW() WHERE id = ${productId}`,
      );
    }
    restored += 1;
  }
  return restored;
}

export async function receiveUnitToQuarantine(
  tx: DbTx,
  params: {
    productId: number;
    variantId?: number | null;
    quantity: number;
    movementType: "return_intake" | "c2b_intake";
    idempotencyKey: string;
    referenceType: "return_request" | "sell_request";
    referenceId: string;
    createdById?: number | null;
  },
): Promise<void> {
  const qty = normalizePositiveInt(params.quantity);
  await assertTargetMatchesProductMode(tx, {
    productId: params.productId,
    variantId: params.variantId ?? undefined,
    quantity: qty,
  });

  // Lock stock row first, then atomically claim idempotency_key via INSERT ON CONFLICT RETURNING id
  // so two concurrent requests can NEVER double-increment on_hand/quarantined.
  await lockStockRow(tx, {
    productId: params.productId,
    variantId: params.variantId ?? undefined,
    quantity: qty,
  });

  const claimed = await postMovement(tx, {
    productId: params.productId,
    variantId: params.variantId ?? null,
    type: params.movementType,
    deltaOnHand: qty,
    deltaReserved: 0,
    deltaQuarantined: qty,
    idempotencyKey: params.idempotencyKey,
    referenceType: params.referenceType,
    referenceId: params.referenceId,
    reason: params.movementType,
    createdById: params.createdById ?? null,
  });

  if (!claimed) return;

  if (params.variantId) {
    await tx.execute(
      sql`UPDATE variants SET on_hand = on_hand + ${qty}, quarantined = quarantined + ${qty}, updated_at = NOW() WHERE id = ${params.variantId}`,
    );
  } else {
    await tx.execute(
      sql`UPDATE products SET on_hand = on_hand + ${qty}, quarantined = quarantined + ${qty}, updated_at = NOW() WHERE id = ${params.productId}`,
    );
  }
}

export async function resolveQuarantinedUnit(
  tx: DbTx,
  params: {
    productId: number;
    variantId?: number | null;
    quantity: number;
    outcome: "restockable" | "damaged";
    idempotencyKey: string;
    referenceType: "return_request" | "sell_request" | "admin";
    referenceId: string;
    createdById?: number | null;
  },
): Promise<void> {
  const qty = normalizePositiveInt(params.quantity);
  const isDamaged = params.outcome === "damaged";
  const deltaOnHand = isDamaged ? -qty : 0;

  await lockStockRow(tx, {
    productId: params.productId,
    variantId: params.variantId ?? undefined,
    quantity: qty,
  });

  // Atomically claim idempotency slot before mutating stock; rollback reverts INSERT if stock check fails.
  const claimed = await postMovement(tx, {
    productId: params.productId,
    variantId: params.variantId ?? null,
    type: isDamaged ? "write_off" : "quarantine_pass",
    deltaOnHand,
    deltaReserved: 0,
    deltaQuarantined: -qty,
    idempotencyKey: params.idempotencyKey,
    referenceType: params.referenceType,
    referenceId: params.referenceId,
    reason: params.outcome,
    createdById: params.createdById ?? null,
  });

  if (!claimed) return;

  const res = params.variantId
    ? await tx.execute(
        sql`UPDATE variants SET on_hand = on_hand + ${deltaOnHand}, quarantined = quarantined - ${qty}, updated_at = NOW() WHERE id = ${params.variantId} AND quarantined >= ${qty} AND on_hand >= ${isDamaged ? qty : 0} RETURNING id`,
      )
    : await tx.execute(
        sql`UPDATE products SET on_hand = on_hand + ${deltaOnHand}, quarantined = quarantined - ${qty}, updated_at = NOW() WHERE id = ${params.productId} AND quarantined >= ${qty} AND on_hand >= ${isDamaged ? qty : 0} RETURNING id`,
      );

  if (!res.rows?.[0]) {
    throw new Error(
      `Insufficient quarantined units to resolve (${params.outcome}) for product #${params.productId}`,
    );
  }
}

export async function checkReservedReconciliation(
  tx: DbTx,
  target: { productId: number; variantId?: number | null },
): Promise<{ storedReserved: number; activeReservationSum: number; matches: boolean }> {
  const stockRes = target.variantId
    ? await tx.execute(sql`SELECT reserved FROM variants WHERE id = ${target.variantId}`)
    : await tx.execute(sql`SELECT reserved FROM products WHERE id = ${target.productId}`);
  const sumRes = target.variantId
    ? await tx.execute(
        sql`SELECT COALESCE(SUM(quantity), 0)::int AS total FROM inventory_reservations WHERE variant_id = ${target.variantId} AND status = 'active'`,
      )
    : await tx.execute(
        sql`SELECT COALESCE(SUM(quantity), 0)::int AS total FROM inventory_reservations WHERE product_id = ${target.productId} AND variant_id IS NULL AND status = 'active'`,
      );
  const storedReserved = Number(stockRes.rows?.[0]?.reserved ?? 0);
  const activeReservationSum = Number(sumRes.rows?.[0]?.total ?? 0);
  return {
    storedReserved,
    activeReservationSum,
    matches: storedReserved === activeReservationSum,
  };
}
