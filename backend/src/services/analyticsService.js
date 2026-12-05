const db = require('../config/db');
const ApiError = require('../utils/apiError');
const { safeJsonParse } = require('../utils/sanitize');
const { logAudit } = require('../utils/auditLogger');

async function getDashboardData(tenantId) {
  const [
    kpiRows,
    dailySales,
    weeklySales,
    monthlySales,
    popularItems,
    categoryPerformance,
    recentOrders,
    recentRequests
  ] = await Promise.all([
    db.query(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE restaurant_id = ? AND DATE(created_at) = CURDATE() AND deleted_at IS NULL) AS todaysOrders,
         (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE restaurant_id = ? AND DATE(created_at) = CURDATE() AND status != 'cancelled' AND deleted_at IS NULL) AS todaysSales,
         (SELECT COUNT(*) FROM orders WHERE restaurant_id = ? AND status IN ('pending','accepted','preparing','ready') AND deleted_at IS NULL) AS pendingOrders,
         (SELECT COUNT(*) FROM orders WHERE restaurant_id = ? AND status = 'completed' AND DATE(created_at) = CURDATE() AND deleted_at IS NULL) AS completedOrders,
         (SELECT COUNT(*) FROM restaurant_tables WHERE restaurant_id = ? AND is_active = 1 AND deleted_at IS NULL AND status != 'available') AS activeTables,
         (SELECT COUNT(*) FROM restaurant_tables WHERE restaurant_id = ? AND is_active = 1 AND deleted_at IS NULL) AS totalTables,
         (SELECT COUNT(*) FROM food_items WHERE restaurant_id = ? AND deleted_at IS NULL) AS totalMenuItems,
         (SELECT COUNT(*) FROM orders WHERE restaurant_id = ? AND status = 'cancelled' AND DATE(created_at) = CURDATE() AND deleted_at IS NULL) AS cancelledOrders,
         (SELECT COALESCE(AVG(total_amount), 0) FROM orders WHERE restaurant_id = ? AND status != 'cancelled' AND deleted_at IS NULL) AS averageOrderValue`,
      [tenantId, tenantId, tenantId, tenantId, tenantId, tenantId, tenantId, tenantId, tenantId]
    ),
    db.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS label,
              COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS sales
       FROM orders
       WHERE restaurant_id = ? AND created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) AND deleted_at IS NULL
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY label ASC`,
      [tenantId]
    ),
    db.query(
      `SELECT MIN(CONCAT('W', WEEK(created_at, 1))) AS label,
              MIN(DATE_FORMAT(created_at, '%Y-%m-%d')) AS weekStart,
              COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS sales
       FROM orders
       WHERE restaurant_id = ? AND created_at >= DATE_SUB(CURDATE(), INTERVAL 8 WEEK) AND deleted_at IS NULL
       GROUP BY YEARWEEK(created_at, 1)
       ORDER BY YEARWEEK(created_at, 1) ASC`,
      [tenantId]
    ),
    db.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS label,
              COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS sales
       FROM orders
       WHERE restaurant_id = ? AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) AND deleted_at IS NULL
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY label ASC`,
      [tenantId]
    ),
    db.query(
      `SELECT oi.food_item_id, oi.item_name_snapshot AS name,
              SUM(oi.quantity) AS totalQuantity,
              COALESCE(SUM(oi.line_total), 0) AS totalRevenue
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE oi.restaurant_id = ? AND o.status != 'cancelled' AND o.deleted_at IS NULL
       GROUP BY oi.food_item_id, oi.item_name_snapshot
       ORDER BY totalQuantity DESC
       LIMIT 8`,
      [tenantId]
    ),
    db.query(
      `SELECT c.id, c.name,
              COALESCE(SUM(oi.quantity), 0) AS itemsSold,
              COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM categories c
       LEFT JOIN food_items fi ON fi.category_id = c.id AND fi.restaurant_id = c.restaurant_id
       LEFT JOIN order_items oi ON oi.food_item_id = fi.id AND oi.restaurant_id = c.restaurant_id
       LEFT JOIN orders o ON o.id = oi.order_id AND o.status != 'cancelled' AND o.deleted_at IS NULL
       WHERE c.restaurant_id = ? AND c.deleted_at IS NULL
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`,
      [tenantId]
    ),
    db.query(
      `SELECT o.id, o.order_number, o.status, o.total_amount, o.created_at, rt.table_number
       FROM orders o
       INNER JOIN restaurant_tables rt ON rt.id = o.table_id
       WHERE o.restaurant_id = ? AND o.deleted_at IS NULL
       ORDER BY o.created_at DESC
       LIMIT 6`,
      [tenantId]
    ),
    db.query(
      `SELECT sr.id, sr.request_type, sr.status, sr.created_at, rt.table_number
       FROM service_requests sr
       INNER JOIN restaurant_tables rt ON rt.id = sr.table_id
       WHERE sr.restaurant_id = ?
       ORDER BY sr.created_at DESC
       LIMIT 6`,
      [tenantId]
    )
  ]);

  return {
    kpis: kpiRows[0],
    charts: {
      dailySales,
      weeklySales,
      monthlySales,
      popularItems,
      categoryPerformance
    },
    recentOrders,
    recentRequests
  };
}

async function getAssignableStaff(tenantId) {
  return db.query(
    `SELECT u.id, u.full_name, r.name AS role_name, r.display_name AS role_display_name
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.restaurant_id = ? AND u.is_active = 1 AND u.deleted_at IS NULL AND r.name IN ('waiter', 'restaurant_manager', 'restaurant_owner')
     ORDER BY u.full_name ASC`,
    [tenantId]
  );
}

async function getReports(tenantId, { dateFrom, dateTo } = {}) {
  const from = dateFrom || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const to = dateTo || new Date().toISOString().slice(0, 10);

  const [
    revenueSummary,
    dailyBreakdown,
    weeklyBreakdown,
    monthlyBreakdown,
    foodSales,
    categorySales,
    cancelledOrders,
    tableSales,
    serviceRequestReport
  ] = await Promise.all([
    db.query(
      `SELECT
         COUNT(*) AS totalOrders,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedOrders,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelledOrders,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN subtotal ELSE 0 END), 0) AS grossSubtotal,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN tax_amount ELSE 0 END), 0) AS totalTax,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN service_charge_amount ELSE 0 END), 0) AS totalServiceCharge,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS totalRevenue,
         COALESCE(AVG(CASE WHEN status != 'cancelled' THEN total_amount END), 0) AS avgOrderValue
       FROM orders
       WHERE restaurant_id = ? AND DATE(created_at) BETWEEN ? AND ? AND deleted_at IS NULL`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS period,
              COUNT(*) AS orderCount,
              SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelledCount,
              COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
       FROM orders
       WHERE restaurant_id = ? AND DATE(created_at) BETWEEN ? AND ? AND deleted_at IS NULL
       GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
       ORDER BY period DESC`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT MIN(CONCAT(YEAR(created_at), '-W', LPAD(WEEK(created_at, 1), 2, '0'))) AS period,
              COUNT(*) AS orderCount,
              COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
       FROM orders
       WHERE restaurant_id = ? AND DATE(created_at) BETWEEN ? AND ? AND deleted_at IS NULL
       GROUP BY YEARWEEK(created_at, 1)
       ORDER BY YEARWEEK(created_at, 1) DESC`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS period,
              COUNT(*) AS orderCount,
              COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
       FROM orders
       WHERE restaurant_id = ? AND DATE(created_at) BETWEEN ? AND ? AND deleted_at IS NULL
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY period DESC`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT oi.food_item_id, oi.item_name_snapshot AS foodName,
              SUM(oi.quantity) AS quantitySold,
              COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE oi.restaurant_id = ? AND o.status != 'cancelled' AND o.deleted_at IS NULL
         AND DATE(o.created_at) BETWEEN ? AND ?
       GROUP BY oi.food_item_id, oi.item_name_snapshot
       ORDER BY revenue DESC`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT c.id AS categoryId, c.name AS categoryName,
              SUM(oi.quantity) AS quantitySold,
              COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       INNER JOIN food_items fi ON fi.id = oi.food_item_id
       INNER JOIN categories c ON c.id = fi.category_id
       WHERE oi.restaurant_id = ? AND o.status != 'cancelled' AND o.deleted_at IS NULL
         AND DATE(o.created_at) BETWEEN ? AND ?
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT o.id, o.order_number, o.total_amount, o.rejection_reason, o.created_at, rt.table_number
       FROM orders o
       INNER JOIN restaurant_tables rt ON rt.id = o.table_id
       WHERE o.restaurant_id = ? AND o.status = 'cancelled' AND o.deleted_at IS NULL
         AND DATE(o.created_at) BETWEEN ? AND ?
       ORDER BY o.created_at DESC`,
      [tenantId, from, to]
    ),
    db.query(
      `SELECT rt.id AS tableId, rt.table_number, rt.table_name,
              COUNT(o.id) AS orderCount,
              COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_amount ELSE 0 END), 0) AS revenue
       FROM restaurant_tables rt
       LEFT JOIN orders o ON o.table_id = rt.id AND o.restaurant_id = rt.restaurant_id
         AND DATE(o.created_at) BETWEEN ? AND ? AND o.deleted_at IS NULL
       WHERE rt.restaurant_id = ? AND rt.deleted_at IS NULL
       GROUP BY rt.id, rt.table_number, rt.table_name
       ORDER BY revenue DESC`,
      [from, to, tenantId]
    ),
    db.query(
      `SELECT sr.request_type,
              COUNT(*) AS totalRequests,
              SUM(CASE WHEN sr.status = 'completed' THEN 1 ELSE 0 END) AS completedCount,
              SUM(CASE WHEN sr.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelledCount,
              ROUND(AVG(TIMESTAMPDIFF(MINUTE, sr.created_at, COALESCE(sr.completed_at, NOW()))), 1) AS avgResolutionMinutes
       FROM service_requests sr
       WHERE sr.restaurant_id = ? AND DATE(sr.created_at) BETWEEN ? AND ?
       GROUP BY sr.request_type
       ORDER BY totalRequests DESC`,
      [tenantId, from, to]
    )
  ]);

  return {
    dateRange: { dateFrom: from, dateTo: to },
    revenueSummary: revenueSummary[0],
    dailyBreakdown,
    weeklyBreakdown,
    monthlyBreakdown,
    foodSales,
    categorySales,
    cancelledOrders,
    tableSales,
    serviceRequestReport
  };
}

function escapeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function exportReportsCsv(tenantId, queryParams) {
  const data = await getReports(tenantId, queryParams);
  const lines = [];
  lines.push(`Report Date Range,${data.dateRange.dateFrom} to ${data.dateRange.dateTo}`);
  lines.push('');
  lines.push('SUMMARY METRIC,VALUE');
  lines.push(`Total Orders,${data.revenueSummary.totalOrders}`);
  lines.push(`Completed Orders,${data.revenueSummary.completedOrders}`);
  lines.push(`Cancelled Orders,${data.revenueSummary.cancelledOrders}`);
  lines.push(`Total Revenue,${data.revenueSummary.totalRevenue}`);
  lines.push(`Total Tax,${data.revenueSummary.totalTax}`);
  lines.push(`Average Order Value,${Number(data.revenueSummary.avgOrderValue || 0).toFixed(2)}`);
  lines.push('');
  lines.push('DAILY ORDERS & REVENUE');
  lines.push('Date,Orders,Cancelled,Revenue');
  for (const row of data.dailyBreakdown) {
    lines.push([row.period, row.orderCount, row.cancelledCount, row.revenue].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push('FOOD-WISE SALES');
  lines.push('Food Item,Quantity Sold,Revenue');
  for (const row of data.foodSales) {
    lines.push([row.foodName, row.quantitySold, row.revenue].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push('CATEGORY-WISE SALES');
  lines.push('Category,Quantity Sold,Revenue');
  for (const row of data.categorySales) {
    lines.push([row.categoryName, row.quantitySold, row.revenue].map(escapeCsvCell).join(','));
  }
  lines.push('');
  lines.push('TABLE-WISE PERFORMANCE');
  lines.push('Table,Table Name,Orders,Revenue');
  for (const row of data.tableSales) {
    lines.push([row.table_number, row.table_name, row.orderCount, row.revenue].map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

async function listCustomers(tenantId, { search = '' } = {}) {
  const conditions = ['c.restaurant_id = ?', 'c.deleted_at IS NULL'];
  const params = [tenantId];
  if (search) {
    conditions.push('(c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  return db.query(
    `SELECT c.*
     FROM customers c
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.last_order_at DESC, c.total_spent DESC
     LIMIT 200`,
    params
  );
}

async function getSettings(tenantId) {
  const rows = await db.query(
    `SELECT r.id, r.name, r.slug, r.logo_url, r.description, r.address, r.city, r.state, r.country,
            r.phone, r.email, r.website, r.currency, r.timezone,
            rs.welcome_message, rs.welcome_message_hi, rs.welcome_message_mr, rs.cover_image_url,
            rs.tax_name, rs.tax_rate, rs.service_charge_rate, rs.currency_code, rs.currency_symbol,
            rs.default_language, rs.enabled_languages, rs.estimated_prep_minutes,
            rs.service_request_cooldown_seconds, rs.opening_hours, rs.auto_accept_orders
     FROM restaurants r
     LEFT JOIN restaurant_settings rs ON rs.restaurant_id = r.id
     WHERE r.id = ? AND r.deleted_at IS NULL
     LIMIT 1`,
    [tenantId]
  );
  if (!rows.length) {
    throw new ApiError(404, 'Restaurant settings not found', 'SETTINGS_NOT_FOUND');
  }
  const s = rows[0];
  return {
    ...s,
    enabled_languages: safeJsonParse(s.enabled_languages, ['en', 'mr', 'hi']),
    opening_hours: safeJsonParse(s.opening_hours, {}),
    auto_accept_orders: Boolean(s.auto_accept_orders)
  };
}

async function updateSettings(tenantId, payload, userId) {
  await db.withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE restaurants
       SET name = ?, description = ?, address = ?, city = ?, state = ?, country = ?,
           phone = ?, email = ?, website = ?, logo_url = ?, currency = ?
       WHERE id = ?`,
      [
        payload.name,
        payload.description || null,
        payload.address || null,
        payload.city || null,
        payload.state || null,
        payload.country || 'India',
        payload.phone || null,
        payload.email || null,
        payload.website || null,
        payload.logoUrl || null,
        payload.currencyCode || 'INR',
        tenantId
      ]
    );

    await conn.execute(
      `UPDATE restaurant_settings
       SET welcome_message = ?, welcome_message_hi = ?, welcome_message_mr = ?,
           cover_image_url = ?, tax_name = ?, tax_rate = ?, service_charge_rate = ?,
           currency_code = ?, currency_symbol = ?, default_language = ?, enabled_languages = ?,
           estimated_prep_minutes = ?, service_request_cooldown_seconds = ?,
           opening_hours = ?, auto_accept_orders = ?
       WHERE restaurant_id = ?`,
      [
        payload.welcomeMessage,
        payload.welcomeMessageHi || null,
        payload.welcomeMessageMr || null,
        payload.coverImageUrl || null,
        payload.taxName,
        payload.taxRate,
        payload.serviceChargeRate,
        payload.currencyCode,
        payload.currencySymbol,
        payload.defaultLanguage,
        JSON.stringify(payload.enabledLanguages),
        payload.estimatedPrepMinutes,
        payload.serviceRequestCooldownSeconds,
        JSON.stringify(payload.openingHours || {}),
        payload.autoAcceptOrders ? 1 : 0,
        tenantId
      ]
    );
  });

  await logAudit({
    restaurantId: tenantId,
    userId,
    action: 'RESTAURANT_SETTINGS_UPDATED',
    entityType: 'restaurant_settings',
    entityId: tenantId
  });

  return getSettings(tenantId);
}

module.exports = {
  getDashboardData,
  getAssignableStaff,
  getReports,
  exportReportsCsv,
  listCustomers,
  getSettings,
  updateSettings
};
