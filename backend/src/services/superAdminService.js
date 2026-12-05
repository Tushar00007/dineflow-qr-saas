const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const { safeJsonParse } = require('../utils/sanitize');
const { logAudit } = require('../utils/auditLogger');

async function getPlatformAnalytics() {
  const [summaryRows, planDistribution, recentRestaurants, revenueTrend] = await Promise.all([
    db.query(`
      SELECT
        (SELECT COUNT(*) FROM restaurants WHERE deleted_at IS NULL) AS totalRestaurants,
        (SELECT COUNT(*) FROM restaurants WHERE is_active = 1 AND deleted_at IS NULL) AS activeRestaurants,
        (SELECT COUNT(*) FROM subscriptions WHERE status = 'trial') AS trialCount,
        (SELECT COUNT(*) FROM subscriptions WHERE status = 'active') AS activeSubCount,
        (SELECT COUNT(*) FROM subscriptions WHERE status IN ('suspended','expired','cancelled')) AS inactiveSubCount,
        (SELECT COUNT(*) FROM orders WHERE deleted_at IS NULL) AS totalPlatformOrders,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status = 'completed' AND deleted_at IS NULL) AS totalPlatformGmv,
        (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL) AS totalUsers
    `),
    db.query(`
      SELECT sp.id, sp.name, sp.monthly_price, COUNT(s.id) AS restaurantCount
      FROM subscription_plans sp
      LEFT JOIN subscriptions s ON s.plan_id = sp.id
      GROUP BY sp.id, sp.name, sp.monthly_price
      ORDER BY sp.monthly_price ASC
    `),
    db.query(`
      SELECT r.id, r.name, r.slug, r.city, r.is_active, r.created_at,
             sp.name AS plan_name, s.status AS subscription_status, s.trial_ends_at,
             (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id AND o.deleted_at IS NULL) AS order_count
      FROM restaurants r
      LEFT JOIN subscriptions s ON s.restaurant_id = r.id
      LEFT JOIN subscription_plans sp ON sp.id = s.plan_id
      WHERE r.deleted_at IS NULL
      ORDER BY r.created_at DESC
      LIMIT 10
    `),
    db.query(`
      SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
             COUNT(*) AS orders,
             COALESCE(SUM(total_amount), 0) AS revenue
      FROM orders
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
        AND status != 'cancelled'
        AND deleted_at IS NULL
      GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
      ORDER BY day ASC
    `)
  ]);

  return {
    summary: summaryRows[0],
    planDistribution,
    recentRestaurants,
    revenueTrend
  };
}

async function listRestaurants({ search = '', status = 'all' } = {}) {
  const conditions = ['r.deleted_at IS NULL'];
  const params = [];

  if (search) {
    conditions.push('(r.name LIKE ? OR r.slug LIKE ? OR r.city LIKE ? OR r.email LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  if (status === 'active') {
    conditions.push('r.is_active = 1');
  } else if (status === 'inactive') {
    conditions.push('r.is_active = 0');
  }

  const rows = await db.query(
    `SELECT r.*,
            s.id AS subscription_id, s.plan_id, s.status AS subscription_status,
            s.billing_cycle, s.trial_starts_at, s.trial_ends_at,
            s.current_period_start, s.current_period_end, s.notes AS subscription_notes,
            sp.name AS plan_name, sp.monthly_price, sp.yearly_price,
            (SELECT u.email FROM users u WHERE u.restaurant_id = r.id AND u.role_id = 2 AND u.deleted_at IS NULL LIMIT 1) AS owner_email,
            (SELECT u.full_name FROM users u WHERE u.restaurant_id = r.id AND u.role_id = 2 AND u.deleted_at IS NULL LIMIT 1) AS owner_name,
            (SELECT COUNT(*) FROM restaurant_tables rt WHERE rt.restaurant_id = r.id AND rt.deleted_at IS NULL) AS table_count,
            (SELECT COUNT(*) FROM food_items fi WHERE fi.restaurant_id = r.id AND fi.deleted_at IS NULL) AS menu_count,
            (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.id AND o.deleted_at IS NULL) AS order_count,
            (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.restaurant_id = r.id AND o.status = 'completed' AND o.deleted_at IS NULL) AS total_sales
     FROM restaurants r
     LEFT JOIN subscriptions s ON s.restaurant_id = r.id
     LEFT JOIN subscription_plans sp ON sp.id = s.plan_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY r.created_at DESC`,
    params
  );

  return rows;
}

async function createRestaurant(payload, actorUserId) {
  const existingSlug = await db.query('SELECT id FROM restaurants WHERE slug = ? LIMIT 1', [payload.slug]);
  if (existingSlug.length) {
    throw new ApiError(409, 'A restaurant with this URL slug already exists', 'SLUG_TAKEN');
  }
  const existingEmail = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', [payload.ownerEmail]);
  if (existingEmail.length) {
    throw new ApiError(409, 'Owner email is already registered', 'EMAIL_TAKEN');
  }
  const plans = await db.query('SELECT * FROM subscription_plans WHERE id = ? LIMIT 1', [payload.planId]);
  if (!plans.length) {
    throw new ApiError(404, 'Selected subscription plan not found', 'PLAN_NOT_FOUND');
  }

  const passwordHash = await bcrypt.hash(payload.ownerPassword, 10);

  const created = await db.withTransaction(async (conn) => {
    const [restRes] = await conn.execute(
      `INSERT INTO restaurants (name, slug, description, address, city, state, country, phone, email, currency, timezone, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        payload.name,
        payload.slug,
        payload.description || null,
        payload.address || null,
        payload.city || null,
        payload.state || null,
        payload.country || 'India',
        payload.phone || null,
        payload.email || payload.ownerEmail,
        payload.currency || 'INR',
        payload.timezone || 'Asia/Kolkata'
      ]
    );
    const restaurantId = restRes.insertId;

    await conn.execute(
      `INSERT INTO restaurant_settings (restaurant_id, currency_code, currency_symbol, enabled_languages)
       VALUES (?, ?, ?, ?)`,
      [restaurantId, payload.currency || 'INR', payload.currency === 'USD' ? '$' : '₹', JSON.stringify(['en', 'mr', 'hi'])]
    );

    const [ownerRes] = await conn.execute(
      `INSERT INTO users (restaurant_id, role_id, full_name, email, phone, password_hash, is_active)
       VALUES (?, 2, ?, ?, ?, ?, 1)`,
      [restaurantId, payload.ownerName, payload.ownerEmail, payload.ownerPhone || null, passwordHash]
    );

    const trialDays = payload.trialDays ?? plans[0].trial_days ?? 14;
    await conn.execute(
      `INSERT INTO subscriptions (restaurant_id, plan_id, status, billing_cycle, trial_starts_at, trial_ends_at, current_period_start, current_period_end, updated_by)
       VALUES (?, ?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), ?)`,
      [
        restaurantId,
        payload.planId,
        payload.subscriptionStatus || 'trial',
        payload.billingCycle || 'monthly',
        trialDays,
        payload.subscriptionStatus === 'active' ? (payload.billingCycle === 'yearly' ? 365 : 30) : trialDays,
        actorUserId
      ]
    );

    // Provision Table 01 with a secure QR token by default
    const [tableRes] = await conn.execute(
      `INSERT INTO restaurant_tables (restaurant_id, table_number, table_name, seating_capacity, floor_section, status, is_active)
       VALUES (?, 'T-01', 'Table 01', 4, 'Main Dining', 'available', 1)`,
      [restaurantId]
    );
    const qrToken = crypto.randomBytes(20).toString('hex');
    const qrUrl = `${env.publicMenuBaseUrl}/menu/${payload.slug}/${qrToken}`;
    await conn.execute(
      `INSERT INTO table_qr_tokens (restaurant_id, table_id, token, qr_url, is_active, created_by)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [restaurantId, tableRes.insertId, qrToken, qrUrl, ownerRes.insertId]
    );

    return { restaurantId, ownerId: ownerRes.insertId };
  });

  await logAudit({
    restaurantId: created.restaurantId,
    userId: actorUserId,
    action: 'RESTAURANT_CREATED',
    entityType: 'restaurant',
    entityId: created.restaurantId,
    details: { slug: payload.slug, planId: payload.planId }
  });

  const rows = await listRestaurants({ search: payload.slug });
  return rows.find((r) => r.id === created.restaurantId) || rows[0];
}

async function updateRestaurantStatus(restaurantId, isActive, actorUserId) {
  const existing = await db.query('SELECT id, name FROM restaurants WHERE id = ? AND deleted_at IS NULL LIMIT 1', [restaurantId]);
  if (!existing.length) {
    throw new ApiError(404, 'Restaurant not found', 'RESTAURANT_NOT_FOUND');
  }
  await db.query('UPDATE restaurants SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, restaurantId]);
  await logAudit({
    restaurantId,
    userId: actorUserId,
    action: isActive ? 'RESTAURANT_ACTIVATED' : 'RESTAURANT_DEACTIVATED',
    entityType: 'restaurant',
    entityId: restaurantId
  });
  return { id: Number(restaurantId), isActive };
}

async function listPlans() {
  const rows = await db.query('SELECT * FROM subscription_plans ORDER BY monthly_price ASC');
  return rows.map((p) => ({
    ...p,
    features: safeJsonParse(p.features, [])
  }));
}

async function createPlan(payload, actorUserId) {
  const existing = await db.query('SELECT id FROM subscription_plans WHERE slug = ? LIMIT 1', [payload.slug]);
  if (existing.length) {
    throw new ApiError(409, 'Plan slug already exists', 'PLAN_SLUG_EXISTS');
  }
  const res = await db.query(
    `INSERT INTO subscription_plans (name, slug, description, monthly_price, yearly_price, max_tables, max_menu_items, max_staff, features, trial_days, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.name,
      payload.slug,
      payload.description || null,
      payload.monthlyPrice,
      payload.yearlyPrice,
      payload.maxTables,
      payload.maxMenuItems,
      payload.maxStaff,
      JSON.stringify(payload.features || []),
      payload.trialDays ?? 14,
      payload.isActive ? 1 : 0
    ]
  );
  await logAudit({
    userId: actorUserId,
    action: 'SUBSCRIPTION_PLAN_CREATED',
    entityType: 'subscription_plan',
    entityId: res.insertId
  });
  const rows = await db.query('SELECT * FROM subscription_plans WHERE id = ?', [res.insertId]);
  return { ...rows[0], features: safeJsonParse(rows[0].features, []) };
}

async function updateSubscription(restaurantId, payload, actorUserId) {
  const existing = await db.query('SELECT id FROM restaurants WHERE id = ? AND deleted_at IS NULL LIMIT 1', [restaurantId]);
  if (!existing.length) {
    throw new ApiError(404, 'Restaurant not found', 'RESTAURANT_NOT_FOUND');
  }
  const plans = await db.query('SELECT * FROM subscription_plans WHERE id = ? LIMIT 1', [payload.planId]);
  if (!plans.length) {
    throw new ApiError(404, 'Plan not found', 'PLAN_NOT_FOUND');
  }

  const trialDays = payload.trialDays ?? plans[0].trial_days ?? 14;
  const periodDays = payload.billingCycle === 'yearly' ? 365 : 30;

  await db.query(
    `UPDATE subscriptions
     SET plan_id = ?,
         status = ?,
         billing_cycle = ?,
         trial_ends_at = CASE WHEN ? = 'trial' THEN DATE_ADD(NOW(), INTERVAL ? DAY) ELSE trial_ends_at END,
         current_period_start = NOW(),
         current_period_end = DATE_ADD(NOW(), INTERVAL ? DAY),
         notes = ?,
         updated_by = ?
     WHERE restaurant_id = ?`,
    [
      payload.planId,
      payload.status,
      payload.billingCycle,
      payload.status,
      trialDays,
      payload.status === 'trial' ? trialDays : periodDays,
      payload.notes || null,
      actorUserId,
      restaurantId
    ]
  );

  await logAudit({
    restaurantId,
    userId: actorUserId,
    action: 'SUBSCRIPTION_UPDATED',
    entityType: 'subscription',
    entityId: restaurantId,
    details: payload
  });

  const rows = await db.query(
    `SELECT s.*, sp.name AS plan_name
     FROM subscriptions s
     INNER JOIN subscription_plans sp ON sp.id = s.plan_id
     WHERE s.restaurant_id = ?`,
    [restaurantId]
  );
  return rows[0];
}

module.exports = {
  getPlatformAnalytics,
  listRestaurants,
  createRestaurant,
  updateRestaurantStatus,
  listPlans,
  createPlan,
  updateSubscription
};
