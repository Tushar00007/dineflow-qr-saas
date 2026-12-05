const db = require('../config/db');
const ApiError = require('../utils/apiError');
const { logAudit } = require('../utils/auditLogger');
const { emitServiceRequestEvent, emitTableEvent } = require('../sockets/socketServer');

async function listServiceRequests(tenantId, { status = 'all' } = {}) {
  const conditions = ['sr.restaurant_id = ?'];
  const params = [tenantId];

  if (status && status !== 'all') {
    conditions.push('sr.status = ?');
    params.push(status);
  }

  return db.query(
    `SELECT sr.*, rt.table_number, rt.table_name, rt.floor_section,
            u.full_name AS assigned_staff_name,
            GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), sr.cooldown_until)) AS cooldown_remaining_seconds
     FROM service_requests sr
     INNER JOIN restaurant_tables rt ON rt.id = sr.table_id
     LEFT JOIN users u ON u.id = sr.assigned_staff_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY FIELD(sr.status, 'new', 'acknowledged', 'in_progress', 'completed', 'cancelled'), sr.created_at DESC
     LIMIT 200`,
    params
  );
}

async function updateServiceRequestStatus(tenantId, requestId, { status, assignedStaffId, note }, actorUser) {
  const existing = await db.query(
    'SELECT * FROM service_requests WHERE id = ? AND restaurant_id = ? LIMIT 1',
    [requestId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Service request not found', 'SERVICE_REQUEST_NOT_FOUND');
  }

  if (assignedStaffId) {
    const staff = await db.query(
      'SELECT id FROM users WHERE id = ? AND restaurant_id = ? AND is_active = 1 AND deleted_at IS NULL LIMIT 1',
      [assignedStaffId, tenantId]
    );
    if (!staff.length) {
      throw new ApiError(400, 'Assigned staff member does not belong to this restaurant', 'INVALID_STAFF');
    }
  }

  const resolvedStaffId = assignedStaffId !== undefined ? assignedStaffId : existing[0].assigned_staff_id;

  await db.withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE service_requests
       SET status = ?,
           assigned_staff_id = ?,
           acknowledged_at = CASE WHEN ? IN ('acknowledged','in_progress') AND acknowledged_at IS NULL THEN NOW() ELSE acknowledged_at END,
           completed_at = CASE WHEN ? = 'completed' THEN NOW() ELSE completed_at END,
           cancelled_at = CASE WHEN ? = 'cancelled' THEN NOW() ELSE cancelled_at END
       WHERE id = ? AND restaurant_id = ?`,
      [status, resolvedStaffId || null, status, status, status, requestId, tenantId]
    );

    if (resolvedStaffId) {
      await conn.execute(
        `INSERT INTO staff_assignments (restaurant_id, user_id, assignment_type, table_id, service_request_id, notes, is_active, assigned_by)
         VALUES (?, ?, 'service_request', ?, ?, ?, ?, ?)`,
        [
          tenantId,
          resolvedStaffId,
          existing[0].table_id,
          requestId,
          note || `Assigned ${existing[0].request_type}`,
          ['completed', 'cancelled'].includes(status) ? 0 : 1,
          actorUser.id
        ]
      );
    }

    if (['completed', 'cancelled'].includes(status)) {
      const [otherReqs] = await conn.execute(
        `SELECT COUNT(*) AS cnt FROM service_requests
         WHERE restaurant_id = ? AND table_id = ? AND id != ? AND status IN ('new','acknowledged','in_progress')`,
        [tenantId, existing[0].table_id, requestId]
      );
      if (Number(otherReqs[0].cnt) === 0) {
        const [activeOrders] = await conn.execute(
          `SELECT COUNT(*) AS cnt FROM orders
           WHERE restaurant_id = ? AND table_id = ? AND status NOT IN ('completed','cancelled') AND deleted_at IS NULL`,
          [tenantId, existing[0].table_id]
        );
        const nextStatus = Number(activeOrders[0].cnt) > 0 ? 'occupied' : 'available';
        await conn.execute(
          'UPDATE restaurant_tables SET status = ? WHERE id = ? AND restaurant_id = ?',
          [nextStatus, existing[0].table_id, tenantId]
        );
      }
    }
  });

  const rows = await db.query(
    `SELECT sr.*, rt.table_number, rt.table_name, rt.floor_section,
            u.full_name AS assigned_staff_name
     FROM service_requests sr
     INNER JOIN restaurant_tables rt ON rt.id = sr.table_id
     LEFT JOIN users u ON u.id = sr.assigned_staff_id
     WHERE sr.id = ? LIMIT 1`,
    [requestId]
  );

  const updated = rows[0];
  emitServiceRequestEvent(tenantId, updated.table_id, updated.assigned_staff_id, 'service_request:updated', updated);
  emitTableEvent(tenantId, 'table:updated', { tableId: updated.table_id });

  await logAudit({
    restaurantId: tenantId,
    userId: actorUser.id,
    action: 'SERVICE_REQUEST_UPDATED',
    entityType: 'service_request',
    entityId: requestId,
    details: { status, assignedStaffId: resolvedStaffId }
  });

  return updated;
}

module.exports = {
  listServiceRequests,
  updateServiceRequestStatus
};
