const crypto = require('crypto');
const db = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const { safeJsonParse } = require('../utils/sanitize');
const { emitOrderEvent, emitServiceRequestEvent, emitTableEvent } = require('../sockets/socketServer');

async function resolveQrContext(restaurantSlug, tableToken, updateLastScanned = false) {
  const rows = await db.query(
    `SELECT r.id AS restaurant_id, r.name AS restaurant_name, r.slug AS restaurant_slug,
            r.logo_url, r.description, r.address, r.city, r.state, r.country, r.phone, r.email, r.currency,
            rs.welcome_message, rs.welcome_message_hi, rs.welcome_message_mr, rs.cover_image_url,
            rs.tax_name, rs.tax_rate, rs.service_charge_rate, rs.currency_code, rs.currency_symbol,
            rs.default_language, rs.enabled_languages, rs.estimated_prep_minutes,
            rs.service_request_cooldown_seconds, rs.opening_hours, rs.auto_accept_orders,
            rt.id AS table_id, rt.table_number, rt.table_name, rt.seating_capacity, rt.floor_section, rt.status AS table_status,
            tqt.id AS qr_token_id, tqt.token AS table_token,
            sub.status AS subscription_status
     FROM table_qr_tokens tqt
     INNER JOIN restaurants r ON r.id = tqt.restaurant_id
     INNER JOIN restaurant_tables rt ON rt.id = tqt.table_id AND rt.restaurant_id = r.id
     LEFT JOIN restaurant_settings rs ON rs.restaurant_id = r.id
     LEFT JOIN subscriptions sub ON sub.restaurant_id = r.id
     WHERE r.slug = ?
       AND r.is_active = 1
       AND r.deleted_at IS NULL
       AND tqt.token = ?
       AND tqt.is_active = 1
       AND tqt.revoked_at IS NULL
       AND rt.is_active = 1
       AND rt.deleted_at IS NULL
     LIMIT 1`,
    [restaurantSlug, tableToken]
  );

  if (!rows.length) {
    throw new ApiError(404, 'Invalid or expired table QR code', 'INVALID_QR_TOKEN');
  }

  const ctx = rows[0];
  if (ctx.subscription_status && ['suspended', 'cancelled', 'expired'].includes(ctx.subscription_status)) {
    throw new ApiError(403, 'This restaurant menu is temporarily unavailable', 'RESTAURANT_UNAVAILABLE');
  }

  if (updateLastScanned) {
    db.query('UPDATE table_qr_tokens SET last_scanned_at = NOW() WHERE id = ?', [ctx.qr_token_id]).catch(() => {});
  }

  return {
    restaurant: {
      id: ctx.restaurant_id,
      name: ctx.restaurant_name,
      slug: ctx.restaurant_slug,
      logoUrl: ctx.logo_url,
      description: ctx.description,
      address: ctx.address,
      city: ctx.city,
      state: ctx.state,
      country: ctx.country,
      phone: ctx.phone,
      email: ctx.email,
      currency: ctx.currency_code || ctx.currency || 'INR',
      currencySymbol: ctx.currency_symbol || '₹',
      welcomeMessage: ctx.welcome_message,
      welcomeMessageHi: ctx.welcome_message_hi,
      welcomeMessageMr: ctx.welcome_message_mr,
      coverImageUrl: ctx.cover_image_url,
      taxName: ctx.tax_name || 'GST',
      taxRate: Number(ctx.tax_rate ?? 5),
      serviceChargeRate: Number(ctx.service_charge_rate ?? 0),
      defaultLanguage: ctx.default_language || 'en',
      enabledLanguages: safeJsonParse(ctx.enabled_languages, ['en', 'mr', 'hi']),
      estimatedPrepMinutes: Number(ctx.estimated_prep_minutes ?? 20),
      serviceRequestCooldownSeconds: Number(ctx.service_request_cooldown_seconds ?? env.serviceRequestCooldownSeconds),
      openingHours: safeJsonParse(ctx.opening_hours, {}),
      autoAcceptOrders: Boolean(ctx.auto_accept_orders)
    },
    table: {
      id: ctx.table_id,
      tableNumber: ctx.table_number,
      tableName: ctx.table_name,
      seatingCapacity: ctx.seating_capacity,
      floorSection: ctx.floor_section,
      status: ctx.table_status,
      token: ctx.table_token
    }
  };
}

async function getMenuByQr(restaurantSlug, tableToken) {
  const ctx = await resolveQrContext(restaurantSlug, tableToken, true);

  const [categories, foodItems, activeOrders, activeRequests] = await Promise.all([
    db.query(
      `SELECT id, name, name_hi, name_mr, description, image_url, display_order
       FROM categories
       WHERE restaurant_id = ? AND is_active = 1 AND deleted_at IS NULL
       ORDER BY display_order ASC, id ASC`,
      [ctx.restaurant.id]
    ),
    db.query(
      `SELECT fi.id, fi.category_id, fi.name, fi.name_hi, fi.name_mr,
              fi.description, fi.description_hi, fi.description_mr,
              fi.price, fi.is_veg, fi.is_available, fi.is_featured, fi.is_popular,
              fi.prep_time_minutes, fi.stock_quantity, fi.image_url, fi.display_order
       FROM food_items fi
       INNER JOIN categories c ON c.id = fi.category_id
       WHERE fi.restaurant_id = ? AND fi.deleted_at IS NULL AND c.is_active = 1 AND c.deleted_at IS NULL
       ORDER BY fi.display_order ASC, fi.id ASC`,
      [ctx.restaurant.id]
    ),
    db.query(
      `SELECT id, order_number, status, total_amount, estimated_prep_minutes, created_at
       FROM orders
       WHERE restaurant_id = ? AND table_id = ? AND deleted_at IS NULL
         AND status NOT IN ('completed', 'cancelled')
       ORDER BY created_at DESC
       LIMIT 10`,
      [ctx.restaurant.id, ctx.table.id]
    ),
    db.query(
      `SELECT id, request_type, status, customer_note, cooldown_until, created_at,
              GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), cooldown_until)) AS cooldown_remaining_seconds
       FROM service_requests
       WHERE restaurant_id = ? AND table_id = ?
         AND (status IN ('new', 'acknowledged', 'in_progress') OR cooldown_until > NOW())
       ORDER BY created_at DESC`,
      [ctx.restaurant.id, ctx.table.id]
    )
  ]);

  return {
    restaurant: ctx.restaurant,
    table: ctx.table,
    categories,
    foodItems,
    activeOrders,
    activeServiceRequests: activeRequests
  };
}

async function generateOrderNumber(conn, restaurantId) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const [countRows] = await conn.execute(
    'SELECT COUNT(*) AS cnt FROM orders WHERE restaurant_id = ? AND DATE(created_at) = CURDATE()',
    [restaurantId]
  );
  const seq = String((countRows[0]?.cnt || 0) + 1).padStart(4, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ORD-${datePart}-${seq}-${suffix}`;
}

async function hydrateOrder(restaurantId, orderId) {
  const orders = await db.query(
    `SELECT o.*, rt.table_number, rt.table_name, rt.floor_section
     FROM orders o
     INNER JOIN restaurant_tables rt ON rt.id = o.table_id
     WHERE o.id = ? AND o.restaurant_id = ? AND o.deleted_at IS NULL
     LIMIT 1`,
    [orderId, restaurantId]
  );
  if (!orders.length) return null;

  const [items, history] = await Promise.all([
    db.query(
      `SELECT id, food_item_id, item_name_snapshot, item_price_snapshot, is_veg_snapshot, quantity, line_total, special_note
       FROM order_items
       WHERE order_id = ? AND restaurant_id = ?
       ORDER BY id ASC`,
      [orderId, restaurantId]
    ),
    db.query(
      `SELECT osh.id, osh.from_status, osh.to_status, osh.note, osh.created_at, u.full_name AS changed_by_name
       FROM order_status_history osh
       LEFT JOIN users u ON u.id = osh.changed_by_user_id
       WHERE osh.order_id = ? AND osh.restaurant_id = ?
       ORDER BY osh.created_at ASC, osh.id ASC`,
      [orderId, restaurantId]
    )
  ]);

  return {
    ...orders[0],
    items,
    statusHistory: history
  };
}

async function placeCustomerOrder(payload) {
  const ctx = await resolveQrContext(payload.restaurantSlug, payload.tableToken, false);
  const restaurantId = ctx.restaurant.id;
  const tableId = ctx.table.id;

  // Idempotency check to handle duplicate order submissions safely
  if (payload.idempotencyKey) {
    const existing = await db.query(
      'SELECT id FROM orders WHERE restaurant_id = ? AND idempotency_key = ? AND deleted_at IS NULL LIMIT 1',
      [restaurantId, payload.idempotencyKey]
    );
    if (existing.length) {
      const hydrated = await hydrateOrder(restaurantId, existing[0].id);
      return { order: hydrated, duplicatePrevented: true };
    }
  }

  // Merge duplicate foodItemId entries if sent in the same payload
  const mergedItemsMap = new Map();
  for (const item of payload.items) {
    const prev = mergedItemsMap.get(item.foodItemId);
    if (prev) {
      prev.quantity += item.quantity;
      if (item.specialNote) {
        prev.specialNote = prev.specialNote ? `${prev.specialNote}; ${item.specialNote}` : item.specialNote;
      }
    } else {
      mergedItemsMap.set(item.foodItemId, {
        foodItemId: item.foodItemId,
        quantity: item.quantity,
        specialNote: item.specialNote || null
      });
    }
  }
  const requestedItems = Array.from(mergedItemsMap.values());
  const itemIds = requestedItems.map((i) => i.foodItemId);

  const createdOrderId = await db.withTransaction(async (conn) => {
    const placeholders = itemIds.map(() => '?').join(',');
    const [dbItems] = await conn.execute(
      `SELECT fi.id, fi.name, fi.price, fi.is_veg, fi.is_available, fi.prep_time_minutes, fi.stock_quantity,
              c.is_active AS category_active
       FROM food_items fi
       INNER JOIN categories c ON c.id = fi.category_id
       WHERE fi.restaurant_id = ? AND fi.id IN (${placeholders}) AND fi.deleted_at IS NULL AND c.deleted_at IS NULL
       FOR UPDATE`,
      [restaurantId, ...itemIds]
    );

    const dbItemMap = new Map(dbItems.map((row) => [Number(row.id), row]));

    let subtotal = 0;
    let maxPrepMinutes = ctx.restaurant.estimatedPrepMinutes || 15;
    const preparedLineItems = [];

    for (const reqItem of requestedItems) {
      const dbItem = dbItemMap.get(Number(reqItem.foodItemId));
      if (!dbItem) {
        throw new ApiError(400, `Food item #${reqItem.foodItemId} does not belong to this restaurant`, 'INVALID_FOOD_ITEM');
      }
      if (!dbItem.category_active || !dbItem.is_available) {
        throw new ApiError(400, `"${dbItem.name}" is currently unavailable and cannot be ordered`, 'ITEM_UNAVAILABLE');
      }
      if (dbItem.stock_quantity !== null && Number(dbItem.stock_quantity) < reqItem.quantity) {
        throw new ApiError(
          400,
          `Insufficient stock for "${dbItem.name}" (available: ${dbItem.stock_quantity})`,
          'INSUFFICIENT_STOCK'
        );
      }

      const unitPrice = Number(dbItem.price);
      const lineTotal = Number((unitPrice * reqItem.quantity).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));
      maxPrepMinutes = Math.max(maxPrepMinutes, Number(dbItem.prep_time_minutes || 15));

      preparedLineItems.push({
        foodItemId: dbItem.id,
        name: dbItem.name,
        price: unitPrice,
        isVeg: dbItem.is_veg ? 1 : 0,
        quantity: reqItem.quantity,
        lineTotal,
        specialNote: reqItem.specialNote
      });

      if (dbItem.stock_quantity !== null) {
        const nextStock = Number(dbItem.stock_quantity) - reqItem.quantity;
        await conn.execute(
          'UPDATE food_items SET stock_quantity = ?, is_available = CASE WHEN ? <= 0 THEN 0 ELSE is_available END WHERE id = ?',
          [nextStock, nextStock, dbItem.id]
        );
      }
    }

    const taxRate = Number(ctx.restaurant.taxRate || 0);
    const serviceChargeRate = Number(ctx.restaurant.serviceChargeRate || 0);
    const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
    const serviceChargeAmount = Number(((subtotal * serviceChargeRate) / 100).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount + serviceChargeAmount).toFixed(2));

    let customerId = null;
    const customerName = payload.customerName ? payload.customerName.trim() : null;
    const customerPhone = payload.customerPhone ? payload.customerPhone.trim() : null;
    if (customerPhone || customerName) {
      if (customerPhone) {
        const [existingCust] = await conn.execute(
          'SELECT id FROM customers WHERE restaurant_id = ? AND phone = ? AND deleted_at IS NULL LIMIT 1',
          [restaurantId, customerPhone]
        );
        if (existingCust.length) {
          customerId = existingCust[0].id;
          await conn.execute(
            `UPDATE customers
             SET name = COALESCE(?, name),
                 visit_count = visit_count + 1,
                 total_orders = total_orders + 1,
                 total_spent = total_spent + ?,
                 last_order_at = NOW()
             WHERE id = ?`,
            [customerName, totalAmount, customerId]
          );
        }
      }
      if (!customerId) {
        const [custRes] = await conn.execute(
          `INSERT INTO customers (restaurant_id, name, phone, visit_count, total_orders, total_spent, last_order_at)
           VALUES (?, ?, ?, 1, 1, ?, NOW())`,
          [restaurantId, customerName || `Table ${ctx.table.tableNumber} Guest`, customerPhone, totalAmount]
        );
        customerId = custRes.insertId;
      }
    }

    const orderNumber = await generateOrderNumber(conn, restaurantId);
    const initialStatus = ctx.restaurant.autoAcceptOrders ? 'accepted' : 'pending';

    const [orderRes] = await conn.execute(
      `INSERT INTO orders (
        restaurant_id, table_id, customer_id, order_number, idempotency_key,
        customer_name, customer_phone, language, status,
        subtotal, tax_rate, tax_amount, service_charge_amount, total_amount,
        special_instructions, estimated_prep_minutes, accepted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        restaurantId,
        tableId,
        customerId,
        orderNumber,
        payload.idempotencyKey || null,
        customerName || `Table ${ctx.table.tableNumber} Guest`,
        customerPhone,
        payload.language || 'en',
        initialStatus,
        subtotal,
        taxRate,
        taxAmount,
        serviceChargeAmount,
        totalAmount,
        payload.specialInstructions || null,
        maxPrepMinutes,
        initialStatus === 'accepted' ? new Date() : null
      ]
    );
    const orderId = orderRes.insertId;

    for (const item of preparedLineItems) {
      await conn.execute(
        `INSERT INTO order_items (
          restaurant_id, order_id, food_item_id, item_name_snapshot, item_price_snapshot,
          is_veg_snapshot, quantity, line_total, special_note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          restaurantId,
          orderId,
          item.foodItemId,
          item.name,
          item.price,
          item.isVeg,
          item.quantity,
          item.lineTotal,
          item.specialNote
        ]
      );
    }

    await conn.execute(
      `INSERT INTO order_status_history (restaurant_id, order_id, from_status, to_status, note)
       VALUES (?, ?, NULL, ?, ?)`,
      [restaurantId, orderId, initialStatus, `Order placed from ${ctx.table.tableNumber} via QR menu`]
    );

    await conn.execute(
      'UPDATE restaurant_tables SET status = ? WHERE id = ? AND restaurant_id = ?',
      ['order_pending', tableId, restaurantId]
    );

    return orderId;
  });

  const hydratedOrder = await hydrateOrder(restaurantId, createdOrderId);
  emitOrderEvent(restaurantId, tableId, hydratedOrder.order_number, 'order:created', hydratedOrder);
  emitTableEvent(restaurantId, 'table:updated', {
    tableId,
    status: 'order_pending'
  });

  return { order: hydratedOrder, duplicatePrevented: false };
}

async function getCustomerOrder(restaurantSlug, tableToken, orderNumber) {
  const ctx = await resolveQrContext(restaurantSlug, tableToken, false);
  const rows = await db.query(
    'SELECT id FROM orders WHERE restaurant_id = ? AND table_id = ? AND order_number = ? AND deleted_at IS NULL LIMIT 1',
    [ctx.restaurant.id, ctx.table.id, orderNumber]
  );
  if (!rows.length) {
    throw new ApiError(404, 'Order not found for this table', 'ORDER_NOT_FOUND');
  }
  const order = await hydrateOrder(ctx.restaurant.id, rows[0].id);
  return { restaurant: ctx.restaurant, table: ctx.table, order };
}

async function listCustomerTableOrders(restaurantSlug, tableToken) {
  const ctx = await resolveQrContext(restaurantSlug, tableToken, false);
  const orders = await db.query(
    `SELECT id, order_number, status, subtotal, tax_amount, service_charge_amount, total_amount,
            estimated_prep_minutes, special_instructions, rejection_reason, created_at, updated_at
     FROM orders
     WHERE restaurant_id = ? AND table_id = ? AND deleted_at IS NULL
       AND created_at >= DATE_SUB(NOW(), INTERVAL 12 HOUR)
     ORDER BY created_at DESC
     LIMIT 20`,
    [ctx.restaurant.id, ctx.table.id]
  );

  for (const ord of orders) {
    ord.items = await db.query(
      `SELECT id, food_item_id, item_name_snapshot, item_price_snapshot, is_veg_snapshot, quantity, line_total, special_note
       FROM order_items WHERE order_id = ? AND restaurant_id = ?`,
      [ord.id, ctx.restaurant.id]
    );
  }

  return orders;
}

async function createCustomerServiceRequest(payload) {
  const ctx = await resolveQrContext(payload.restaurantSlug, payload.tableToken, false);
  const restaurantId = ctx.restaurant.id;
  const tableId = ctx.table.id;
  const cooldownSeconds = ctx.restaurant.serviceRequestCooldownSeconds || 120;

  const recent = await db.query(
    `SELECT id, GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), cooldown_until)) AS remaining_seconds
     FROM service_requests
     WHERE restaurant_id = ? AND table_id = ? AND request_type = ?
       AND cooldown_until > NOW()
       AND status != 'cancelled'
     ORDER BY created_at DESC
     LIMIT 1`,
    [restaurantId, tableId, payload.requestType]
  );

  if (recent.length && recent[0].remaining_seconds > 0) {
    throw new ApiError(
      429,
      `Please wait ${recent[0].remaining_seconds} seconds before sending another ${payload.requestType.replace('_', ' ')} request.`,
      'SERVICE_REQUEST_COOLDOWN',
      { retryAfterSeconds: Number(recent[0].remaining_seconds) }
    );
  }

  const res = await db.query(
    `INSERT INTO service_requests (restaurant_id, table_id, request_type, status, customer_note, cooldown_until)
     VALUES (?, ?, ?, 'new', ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [restaurantId, tableId, payload.requestType, payload.customerNote || null, cooldownSeconds]
  );

  await db.query(
    `UPDATE restaurant_tables
     SET status = 'service_required'
     WHERE id = ? AND restaurant_id = ?`,
    [tableId, restaurantId]
  );

  const createdRows = await db.query(
    `SELECT sr.*, rt.table_number, rt.table_name, rt.floor_section,
            GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), sr.cooldown_until)) AS cooldown_remaining_seconds
     FROM service_requests sr
     INNER JOIN restaurant_tables rt ON rt.id = sr.table_id
     WHERE sr.id = ? LIMIT 1`,
    [res.insertId]
  );

  const requestRecord = createdRows[0];
  emitServiceRequestEvent(restaurantId, tableId, null, 'service_request:created', requestRecord);
  emitTableEvent(restaurantId, 'table:updated', { tableId, status: 'service_required' });

  return requestRecord;
}

async function listCustomerServiceRequests(restaurantSlug, tableToken) {
  const ctx = await resolveQrContext(restaurantSlug, tableToken, false);
  return db.query(
    `SELECT id, request_type, status, customer_note, cooldown_until, created_at,
            GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), cooldown_until)) AS cooldown_remaining_seconds
     FROM service_requests
     WHERE restaurant_id = ? AND table_id = ?
       AND created_at >= DATE_SUB(NOW(), INTERVAL 12 HOUR)
     ORDER BY created_at DESC
     LIMIT 20`,
    [ctx.restaurant.id, ctx.table.id]
  );
}

module.exports = {
  resolveQrContext,
  getMenuByQr,
  placeCustomerOrder,
  getCustomerOrder,
  listCustomerTableOrders,
  createCustomerServiceRequest,
  listCustomerServiceRequests,
  hydrateOrder
};
