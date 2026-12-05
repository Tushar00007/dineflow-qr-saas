const crypto = require('crypto');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');
const db = require('../config/db');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const { logAudit } = require('../utils/auditLogger');
const { emitTableEvent } = require('../sockets/socketServer');

async function listTables(tenantId) {
  return db.query(
    `SELECT rt.*,
            tqt.id AS qr_token_id, tqt.token AS qr_token, tqt.qr_url, tqt.last_scanned_at,
            (SELECT COUNT(*) FROM orders o WHERE o.table_id = rt.id AND o.restaurant_id = rt.restaurant_id AND o.status NOT IN ('completed','cancelled') AND o.deleted_at IS NULL) AS active_orders_count,
            (SELECT COUNT(*) FROM service_requests sr WHERE sr.table_id = rt.id AND sr.restaurant_id = rt.restaurant_id AND sr.status IN ('new','acknowledged','in_progress')) AS active_requests_count
     FROM restaurant_tables rt
     LEFT JOIN table_qr_tokens tqt ON tqt.table_id = rt.id AND tqt.restaurant_id = rt.restaurant_id AND tqt.is_active = 1 AND tqt.revoked_at IS NULL
     WHERE rt.restaurant_id = ? AND rt.deleted_at IS NULL
     ORDER BY rt.table_number ASC, rt.id ASC`,
    [tenantId]
  );
}

async function createTable(tenantId, payload, userId) {
  const duplicate = await db.query(
    'SELECT id FROM restaurant_tables WHERE restaurant_id = ? AND table_number = ? AND deleted_at IS NULL LIMIT 1',
    [tenantId, payload.tableNumber]
  );
  if (duplicate.length) {
    throw new ApiError(409, `Table ${payload.tableNumber} already exists`, 'TABLE_NUMBER_EXISTS');
  }

  const restRows = await db.query('SELECT slug FROM restaurants WHERE id = ? LIMIT 1', [tenantId]);
  const slug = restRows[0].slug;

  const tableId = await db.withTransaction(async (conn) => {
    const [res] = await conn.execute(
      `INSERT INTO restaurant_tables (restaurant_id, table_number, table_name, seating_capacity, floor_section, status, is_active)
       VALUES (?, ?, ?, ?, ?, 'available', ?)`,
      [tenantId, payload.tableNumber, payload.tableName, payload.seatingCapacity, payload.floorSection, payload.isActive ? 1 : 0]
    );
    const newTableId = res.insertId;
    const token = crypto.randomBytes(20).toString('hex');
    const qrUrl = `${env.publicMenuBaseUrl}/menu/${slug}/${token}`;
    await conn.execute(
      `INSERT INTO table_qr_tokens (restaurant_id, table_id, token, qr_url, is_active, created_by)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [tenantId, newTableId, token, qrUrl, userId]
    );
    return newTableId;
  });

  await logAudit({ restaurantId: tenantId, userId, action: 'TABLE_CREATED', entityType: 'restaurant_table', entityId: tableId });
  const tables = await listTables(tenantId);
  return tables.find((t) => t.id === tableId);
}

async function updateTable(tenantId, tableId, payload, userId) {
  const existing = await db.query(
    'SELECT id FROM restaurant_tables WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [tableId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }
  const dup = await db.query(
    'SELECT id FROM restaurant_tables WHERE restaurant_id = ? AND table_number = ? AND id != ? AND deleted_at IS NULL LIMIT 1',
    [tenantId, payload.tableNumber, tableId]
  );
  if (dup.length) {
    throw new ApiError(409, `Table ${payload.tableNumber} already exists`, 'TABLE_NUMBER_EXISTS');
  }

  await db.query(
    `UPDATE restaurant_tables
     SET table_number = ?, table_name = ?, seating_capacity = ?, floor_section = ?, is_active = ?
     WHERE id = ? AND restaurant_id = ?`,
    [payload.tableNumber, payload.tableName, payload.seatingCapacity, payload.floorSection, payload.isActive ? 1 : 0, tableId, tenantId]
  );

  await logAudit({ restaurantId: tenantId, userId, action: 'TABLE_UPDATED', entityType: 'restaurant_table', entityId: tableId });
  const tables = await listTables(tenantId);
  return tables.find((t) => t.id === Number(tableId));
}

async function updateTableStatus(tenantId, tableId, status, userId) {
  const existing = await db.query(
    'SELECT id FROM restaurant_tables WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [tableId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }
  await db.query('UPDATE restaurant_tables SET status = ? WHERE id = ? AND restaurant_id = ?', [status, tableId, tenantId]);
  emitTableEvent(tenantId, 'table:updated', { tableId: Number(tableId), status });
  await logAudit({ restaurantId: tenantId, userId, action: 'TABLE_STATUS_UPDATED', entityType: 'restaurant_table', entityId: tableId, details: { status } });
  const tables = await listTables(tenantId);
  return tables.find((t) => t.id === Number(tableId));
}

async function deleteTable(tenantId, tableId, userId) {
  const existing = await db.query(
    'SELECT id FROM restaurant_tables WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [tableId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }
  const activeOrders = await db.query(
    `SELECT COUNT(*) AS cnt FROM orders
     WHERE restaurant_id = ? AND table_id = ? AND deleted_at IS NULL
       AND status NOT IN ('completed', 'cancelled')`,
    [tenantId, tableId]
  );
  if (Number(activeOrders[0].cnt) > 0) {
    throw new ApiError(400, 'Cannot delete a table with active orders. Complete or cancel orders first.', 'TABLE_HAS_ACTIVE_ORDERS');
  }

  await db.withTransaction(async (conn) => {
    await conn.execute('UPDATE restaurant_tables SET deleted_at = NOW(), is_active = 0 WHERE id = ? AND restaurant_id = ?', [tableId, tenantId]);
    await conn.execute('UPDATE table_qr_tokens SET is_active = 0, revoked_at = NOW() WHERE table_id = ? AND restaurant_id = ? AND is_active = 1', [tableId, tenantId]);
  });

  await logAudit({ restaurantId: tenantId, userId, action: 'TABLE_DELETED', entityType: 'restaurant_table', entityId: tableId });
}

async function regenerateQrToken(tenantId, tableId, userId) {
  const existing = await db.query(
    `SELECT rt.id, r.slug
     FROM restaurant_tables rt
     INNER JOIN restaurants r ON r.id = rt.restaurant_id
     WHERE rt.id = ? AND rt.restaurant_id = ? AND rt.deleted_at IS NULL
     LIMIT 1`,
    [tableId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }

  const newToken = crypto.randomBytes(20).toString('hex');
  const qrUrl = `${env.publicMenuBaseUrl}/menu/${existing[0].slug}/${newToken}`;

  await db.withTransaction(async (conn) => {
    await conn.execute(
      'UPDATE table_qr_tokens SET is_active = 0, revoked_at = NOW() WHERE table_id = ? AND restaurant_id = ? AND is_active = 1',
      [tableId, tenantId]
    );
    await conn.execute(
      'INSERT INTO table_qr_tokens (restaurant_id, table_id, token, qr_url, is_active, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      [tenantId, tableId, newToken, qrUrl, userId]
    );
  });

  await logAudit({ restaurantId: tenantId, userId, action: 'QR_TOKEN_REGENERATED', entityType: 'table_qr_tokens', entityId: tableId });
  const tables = await listTables(tenantId);
  return tables.find((t) => t.id === Number(tableId));
}

async function getQrPngBuffer(tenantId, tableId) {
  const rows = await db.query(
    `SELECT rt.table_number, rt.table_name, tqt.qr_url
     FROM restaurant_tables rt
     INNER JOIN table_qr_tokens tqt ON tqt.table_id = rt.id AND tqt.is_active = 1 AND tqt.revoked_at IS NULL
     WHERE rt.id = ? AND rt.restaurant_id = ? AND rt.deleted_at IS NULL
     LIMIT 1`,
    [tableId, tenantId]
  );
  if (!rows.length) {
    throw new ApiError(404, 'Active QR code not found for this table', 'QR_NOT_FOUND');
  }
  const buffer = await QRCode.toBuffer(rows[0].qr_url, {
    type: 'png',
    width: 600,
    margin: 2,
    color: { dark: '#1B4332', light: '#FFFFFF' }
  });
  return { buffer, tableNumber: rows[0].table_number };
}

async function getQrPdfBuffer(tenantId, tableId) {
  const rows = await db.query(
    `SELECT rt.table_number, rt.table_name, rt.floor_section, tqt.qr_url, r.name AS restaurant_name
     FROM restaurant_tables rt
     INNER JOIN restaurants r ON r.id = rt.restaurant_id
     INNER JOIN table_qr_tokens tqt ON tqt.table_id = rt.id AND tqt.is_active = 1 AND tqt.revoked_at IS NULL
     WHERE rt.id = ? AND rt.restaurant_id = ? AND rt.deleted_at IS NULL
     LIMIT 1`,
    [tableId, tenantId]
  );
  if (!rows.length) {
    throw new ApiError(404, 'Active QR code not found for this table', 'QR_NOT_FOUND');
  }

  const info = rows[0];
  const pngBuffer = await QRCode.toBuffer(info.qr_url, {
    type: 'png',
    width: 500,
    margin: 2,
    color: { dark: '#1B4332', light: '#FFFFFF' }
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', margin: 36 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve({ buffer: Buffer.concat(chunks), tableNumber: info.table_number }));
    doc.on('error', reject);

    doc.rect(18, 18, doc.page.width - 36, doc.page.height - 36).lineWidth(2).stroke('#1B4332');
    doc.moveDown(0.5);
    doc.fontSize(20).fillColor('#1B4332').text(info.restaurant_name, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(12).fillColor('#6B7280').text('SCAN TO VIEW MENU & ORDER FROM YOUR TABLE', { align: 'center' });
    doc.moveDown(1);

    const qrSize = 210;
    const x = (doc.page.width - qrSize) / 2;
    doc.image(pngBuffer, x, doc.y, { width: qrSize, height: qrSize });
    doc.y += qrSize + 20;

    doc.fontSize(24).fillColor('#111827').text(`Table ${info.table_number}`, { align: 'center' });
    doc.fontSize(13).fillColor('#4B5563').text(`${info.table_name} • ${info.floor_section}`, { align: 'center' });
    doc.moveDown(1);
    doc.fontSize(9).fillColor('#9CA3AF').text(info.qr_url, { align: 'center' });

    doc.end();
  });
}

module.exports = {
  listTables,
  createTable,
  updateTable,
  updateTableStatus,
  deleteTable,
  regenerateQrToken,
  getQrPngBuffer,
  getQrPdfBuffer
};
