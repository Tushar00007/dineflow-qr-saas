const bcrypt = require('bcryptjs');
const db = require('../config/db');
const ApiError = require('../utils/apiError');
const { logAudit } = require('../utils/auditLogger');

async function listStaff(tenantId) {
  return db.query(
    `SELECT u.id, u.restaurant_id, u.role_id, u.full_name, u.email, u.phone, u.is_active, u.last_login_at, u.created_at,
            r.name AS role_name, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.restaurant_id = ? AND u.deleted_at IS NULL
     ORDER BY u.role_id ASC, u.full_name ASC`,
    [tenantId]
  );
}

async function listAssignableRoles() {
  return db.query(
    "SELECT id, name, display_name, description FROM roles WHERE name != 'super_admin' ORDER BY id ASC"
  );
}

async function createStaff(tenantId, payload, actorUser) {
  const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [payload.email]);
  if (existing.length) {
    throw new ApiError(409, 'A user with this email already exists', 'EMAIL_EXISTS');
  }

  const hash = await bcrypt.hash(payload.password, 10);
  const res = await db.query(
    `INSERT INTO users (restaurant_id, role_id, full_name, email, phone, password_hash, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [tenantId, payload.roleId, payload.fullName, payload.email, payload.phone || null, hash, payload.isActive ? 1 : 0]
  );

  await logAudit({
    restaurantId: tenantId,
    userId: actorUser.id,
    action: 'STAFF_CREATED',
    entityType: 'user',
    entityId: res.insertId,
    details: { roleId: payload.roleId, email: payload.email }
  });

  const staff = await listStaff(tenantId);
  return staff.find((s) => s.id === res.insertId);
}

async function updateStaff(tenantId, staffId, payload, actorUser) {
  const existing = await db.query(
    'SELECT id FROM users WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [staffId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Staff member not found', 'STAFF_NOT_FOUND');
  }
  if (Number(staffId) === Number(actorUser.id) && !payload.isActive) {
    throw new ApiError(400, 'You cannot deactivate your own active account', 'CANNOT_DEACTIVATE_SELF');
  }

  await db.query(
    `UPDATE users
     SET full_name = ?, phone = ?, role_id = ?, is_active = ?
     WHERE id = ? AND restaurant_id = ?`,
    [payload.fullName, payload.phone || null, payload.roleId, payload.isActive ? 1 : 0, staffId, tenantId]
  );

  await logAudit({
    restaurantId: tenantId,
    userId: actorUser.id,
    action: 'STAFF_UPDATED',
    entityType: 'user',
    entityId: staffId,
    details: { roleId: payload.roleId, isActive: payload.isActive }
  });

  const staff = await listStaff(tenantId);
  return staff.find((s) => s.id === Number(staffId));
}

async function resetStaffPassword(tenantId, staffId, newPassword, actorUser) {
  const existing = await db.query(
    'SELECT id FROM users WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [staffId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Staff member not found', 'STAFF_NOT_FOUND');
  }
  const hash = await bcrypt.hash(newPassword, 10);
  await db.query('UPDATE users SET password_hash = ? WHERE id = ? AND restaurant_id = ?', [hash, staffId, tenantId]);
  await logAudit({
    restaurantId: tenantId,
    userId: actorUser.id,
    action: 'STAFF_PASSWORD_RESET',
    entityType: 'user',
    entityId: staffId
  });
}

module.exports = {
  listStaff,
  listAssignableRoles,
  createStaff,
  updateStaff,
  resetStaffPassword
};
