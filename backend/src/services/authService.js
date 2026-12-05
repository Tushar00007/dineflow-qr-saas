const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const { logAudit } = require('../utils/auditLogger');

async function login({ email, password, ipAddress, userAgent }) {
  const rows = await db.query(
    `SELECT u.id, u.restaurant_id, u.role_id, u.full_name, u.email, u.phone, u.password_hash, u.is_active,
            r.name AS role_name, r.display_name AS role_display_name,
            rest.name AS restaurant_name, rest.slug AS restaurant_slug, rest.is_active AS restaurant_is_active,
            sub.status AS subscription_status
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     LEFT JOIN restaurants rest ON rest.id = u.restaurant_id AND rest.deleted_at IS NULL
     LEFT JOIN subscriptions sub ON sub.restaurant_id = u.restaurant_id
     WHERE LOWER(u.email) = LOWER(?) AND u.deleted_at IS NULL
     LIMIT 1`,
    [email]
  );

  if (!rows.length) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const user = rows[0];
  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new ApiError(403, 'Account is deactivated. Contact your administrator.', 'ACCOUNT_INACTIVE');
  }

  if (user.role_name !== 'super_admin') {
    if (!user.restaurant_id || !user.restaurant_is_active) {
      throw new ApiError(403, 'Restaurant account is currently inactive.', 'RESTAURANT_INACTIVE');
    }
    if (user.subscription_status && ['suspended', 'cancelled', 'expired'].includes(user.subscription_status)) {
      throw new ApiError(403, `Subscription is ${user.subscription_status}. Please contact platform support.`, 'SUBSCRIPTION_BLOCKED');
    }
  }

  await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

  const permRows = await db.query(
    `SELECT p.code
     FROM role_permissions rp
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = ?`,
    [user.role_id]
  );

  const token = jwt.sign(
    {
      sub: user.id,
      role: user.role_name,
      restaurantId: user.restaurant_id || null
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  await logAudit({
    restaurantId: user.restaurant_id,
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
    details: { role: user.role_name },
    ipAddress,
    userAgent
  });

  return {
    token,
    user: {
      id: user.id,
      restaurantId: user.restaurant_id,
      roleId: user.role_id,
      role: user.role_name,
      roleDisplayName: user.role_display_name,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      restaurantName: user.restaurant_name,
      restaurantSlug: user.restaurant_slug,
      subscriptionStatus: user.subscription_status,
      permissions: permRows.map((p) => p.code)
    }
  };
}

async function updateProfile(userId, { fullName, phone }) {
  await db.query(
    'UPDATE users SET full_name = ?, phone = ? WHERE id = ? AND deleted_at IS NULL',
    [fullName, phone || null, userId]
  );
  const rows = await db.query(
    `SELECT u.id, u.restaurant_id, u.role_id, u.full_name, u.email, u.phone,
            r.name AS role_name, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? LIMIT 1`,
    [userId]
  );
  return rows[0];
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const rows = await db.query('SELECT id, restaurant_id, password_hash FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1', [userId]);
  if (!rows.length) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND');
  }
  const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!matches) {
    throw new ApiError(400, 'Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
  }
  const newHash = await bcrypt.hash(newPassword, 10);
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);
  await logAudit({
    restaurantId: rows[0].restaurant_id,
    userId,
    action: 'PASSWORD_CHANGED',
    entityType: 'user',
    entityId: userId
  });
}

module.exports = {
  login,
  updateProfile,
  changePassword
};
