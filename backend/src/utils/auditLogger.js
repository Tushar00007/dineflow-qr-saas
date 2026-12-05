const db = require('../config/db');

async function logAudit({
  restaurantId = null,
  userId = null,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
  userAgent = null
}) {
  try {
    await db.query(
      `INSERT INTO audit_logs (restaurant_id, user_id, action, entity_type, entity_id, details, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        restaurantId,
        userId,
        action,
        entityType,
        entityId !== null && entityId !== undefined ? String(entityId) : null,
        details ? JSON.stringify(details) : null,
        ipAddress ? String(ipAddress).slice(0, 64) : null,
        userAgent ? String(userAgent).slice(0, 300) : null
      ]
    );
  } catch (err) {
    console.error('[AuditLog] Failed to write audit log:', err.message);
  }
}

module.exports = { logAudit };
