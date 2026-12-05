const db = require('../config/db');
const ApiError = require('../utils/apiError');
const { logAudit } = require('../utils/auditLogger');
const { emitOrderEvent, emitTableEvent } = require('../sockets/socketServer');
const { hydrateOrder } = require('./publicMenuService');

const ALLOWED_TRANSITIONS = {
  pending: ['accepted', 'preparing', 'cancelled'],
  accepted: ['preparing', 'ready', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served', 'completed'],
  served: ['completed'],
  completed: [],
  cancelled: []
};

const KDS_ALLOWED_TARGET_STATUSES = ['accepted', 'preparing', 'ready'];

async function listOrders(tenantId, { status = '', search = '', dateFrom = '', dateTo = '', limit = 100, activeOnly = false } = {}) {
  const conditions = ['o.restaurant_id = ?', 'o.deleted_at IS NULL'];
  const params = [tenantId];

  if (activeOnly) {
    conditions.push("o.status IN ('pending', 'accepted', 'preparing', 'ready', 'served')");
  } else if (status && status !== 'all') {
    conditions.push('o.status = ?');
    params.push(status);
  }

  if (search) {
    conditions.push('(o.order_number LIKE ? OR rt.table_number LIKE ? OR o.customer_name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  if (dateFrom) {
    conditions.push('DATE(o.created_at) >= ?');
    params.push(dateFrom);
  }

  if (dateTo) {
    conditions.push('DATE(o.created_at) <= ?');
    params.push(dateTo);
  }

  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 500);
  const orders = await db.query(
    `SELECT o.*, rt.table_number, rt.table_name, rt.floor_section,
            TIMESTAMPDIFF(MINUTE, o.created_at, NOW()) AS waiting_minutes
     FROM orders o
     INNER JOIN restaurant_tables rt ON rt.id = o.table_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY o.created_at DESC
     LIMIT ${safeLimit}`,
    params
  );

  if (!orders.length) return [];

  const orderIds = orders.map((o) => o.id);
  const placeholders = orderIds.map(() => '?').join(',');
  const allItems = await db.query(
    `SELECT id, order_id, food_item_id, item_name_snapshot, item_price_snapshot, is_veg_snapshot, quantity, line_total, special_note
     FROM order_items
     WHERE restaurant_id = ? AND order_id IN (${placeholders})
     ORDER BY id ASC`,
    [tenantId, ...orderIds]
  );

  const itemsByOrder = new Map();
  for (const item of allItems) {
    const arr = itemsByOrder.get(item.order_id) || [];
    arr.push(item);
    itemsByOrder.set(item.order_id, arr);
  }

  return orders.map((o) => ({
    ...o,
    items: itemsByOrder.get(o.id) || []
  }));
}

async function getOrderById(tenantId, orderId) {
  const order = await hydrateOrder(tenantId, orderId);
  if (!order) {
    throw new ApiError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }
  return order;
}

async function listKdsOrders(tenantId, statusFilter = 'all') {
  const conditions = ['o.restaurant_id = ?', 'o.deleted_at IS NULL'];
  const params = [tenantId];

  if (statusFilter && statusFilter !== 'all' && ['pending', 'accepted', 'preparing', 'ready'].includes(statusFilter)) {
    conditions.push('o.status = ?');
    params.push(statusFilter);
  } else {
    conditions.push("o.status IN ('pending', 'accepted', 'preparing', 'ready')");
  }

  const orders = await db.query(
    `SELECT o.id, o.restaurant_id, o.table_id, o.order_number, o.status,
            o.special_instructions, o.estimated_prep_minutes, o.created_at, o.accepted_at, o.preparing_at, o.ready_at,
            rt.table_number, rt.table_name, rt.floor_section,
            TIMESTAMPDIFF(MINUTE, o.created_at, NOW()) AS waiting_minutes
     FROM orders o
     INNER JOIN restaurant_tables rt ON rt.id = o.table_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY FIELD(o.status, 'pending', 'accepted', 'preparing', 'ready'), o.created_at ASC`,
    params
  );

  if (!orders.length) return [];
  const orderIds = orders.map((o) => o.id);
  const placeholders = orderIds.map(() => '?').join(',');
  const items = await db.query(
    `SELECT id, order_id, food_item_id, item_name_snapshot, is_veg_snapshot, quantity, special_note
     FROM order_items
     WHERE restaurant_id = ? AND order_id IN (${placeholders})
     ORDER BY id ASC`,
    [tenantId, ...orderIds]
  );

  const map = new Map();
  for (const item of items) {
    const arr = map.get(item.order_id) || [];
    arr.push(item);
    map.set(item.order_id, arr);
  }

  return orders.map((o) => ({ ...o, items: map.get(o.id) || [] }));
}

async function updateOrderStatus(tenantId, orderId, { status, rejectionReason, note }, actorUser, isKdsAction = false) {
  if (isKdsAction && !KDS_ALLOWED_TARGET_STATUSES.includes(status)) {
    throw new ApiError(403, 'Kitchen staff can only transition orders to Accepted, Preparing, or Ready', 'KDS_STATUS_FORBIDDEN');
  }

  if (status === 'cancelled' && !rejectionReason) {
    throw new ApiError(400, 'Please provide a reason when rejecting or cancelling an order', 'REJECTION_REASON_REQUIRED');
  }

  const updatedMeta = await db.withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      'SELECT * FROM orders WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL FOR UPDATE',
      [orderId, tenantId]
    );
    if (!rows.length) {
      throw new ApiError(404, 'Order not found', 'ORDER_NOT_FOUND');
    }

    const order = rows[0];
    const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      throw new ApiError(400, `Cannot change order status from "${order.status}" to "${status}"`, 'INVALID_STATUS_TRANSITION');
    }

    const timestampColMap = {
      accepted: 'accepted_at',
      preparing: 'preparing_at',
      ready: 'ready_at',
      served: 'served_at',
      completed: 'completed_at',
      cancelled: 'cancelled_at'
    };
    const tsCol = timestampColMap[status];

    await conn.execute(
      `UPDATE orders
       SET status = ?,
           rejection_reason = COALESCE(?, rejection_reason),
           ${tsCol ? `${tsCol} = NOW(),` : ''}
           updated_at = NOW()
       WHERE id = ? AND restaurant_id = ?`,
      [status, status === 'cancelled' ? rejectionReason : null, orderId, tenantId]
    );

    await conn.execute(
      `INSERT INTO order_status_history (restaurant_id, order_id, from_status, to_status, changed_by_user_id, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [tenantId, orderId, order.status, status, actorUser.id, note || rejectionReason || null]
    );

    // Update table status based on remaining active orders at that table
    const [remaining] = await conn.execute(
      `SELECT COUNT(*) AS active_cnt,
              SUM(CASE WHEN status IN ('pending', 'accepted', 'preparing', 'ready') THEN 1 ELSE 0 END) AS open_kitchen_cnt
       FROM orders
       WHERE restaurant_id = ? AND table_id = ? AND id != ? AND deleted_at IS NULL
         AND status NOT IN ('completed', 'cancelled')`,
      [tenantId, order.table_id, orderId]
    );

    let nextTableStatus = null;
    if (['completed', 'cancelled'].includes(status) && Number(remaining[0].active_cnt) === 0) {
      nextTableStatus = 'available';
    } else if (status === 'served') {
      nextTableStatus = 'occupied';
    } else if (status === 'accepted' || status === 'preparing' || status === 'ready') {
      nextTableStatus = 'occupied';
    }

    if (nextTableStatus) {
      await conn.execute(
        `UPDATE restaurant_tables
         SET status = CASE WHEN status = 'service_required' AND ? != 'available' THEN status ELSE ? END
         WHERE id = ? AND restaurant_id = ?`,
        [nextTableStatus, nextTableStatus, order.table_id, tenantId]
      );
    }

    return { tableId: order.table_id, orderNumber: order.order_number, nextTableStatus, previousStatus: order.status };
  });

  const hydrated = await hydrateOrder(tenantId, orderId);
  emitOrderEvent(tenantId, updatedMeta.tableId, updatedMeta.orderNumber, 'order:updated', hydrated);
  if (updatedMeta.nextTableStatus) {
    emitTableEvent(tenantId, 'table:updated', {
      tableId: updatedMeta.tableId,
      status: updatedMeta.nextTableStatus
    });
  }

  await logAudit({
    restaurantId: tenantId,
    userId: actorUser.id,
    action: 'ORDER_STATUS_UPDATED',
    entityType: 'order',
    entityId: orderId,
    details: { from: updatedMeta.previousStatus, to: status, note: note || rejectionReason || null }
  });

  return hydrated;
}

module.exports = {
  listOrders,
  getOrderById,
  listKdsOrders,
  updateOrderStatus
};
