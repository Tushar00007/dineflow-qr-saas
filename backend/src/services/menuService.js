const db = require('../config/db');
const ApiError = require('../utils/apiError');
const { logAudit } = require('../utils/auditLogger');

async function listCategories(tenantId) {
  return db.query(
    `SELECT c.*,
            (SELECT COUNT(*) FROM food_items fi WHERE fi.category_id = c.id AND fi.deleted_at IS NULL) AS item_count
     FROM categories c
     WHERE c.restaurant_id = ? AND c.deleted_at IS NULL
     ORDER BY c.display_order ASC, c.id ASC`,
    [tenantId]
  );
}

async function createCategory(tenantId, payload, userId) {
  const res = await db.query(
    `INSERT INTO categories (restaurant_id, name, name_hi, name_mr, description, image_url, display_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tenantId,
      payload.name,
      payload.nameHi || null,
      payload.nameMr || null,
      payload.description || null,
      payload.imageUrl || null,
      payload.displayOrder ?? 0,
      payload.isActive ? 1 : 0
    ]
  );
  await logAudit({ restaurantId: tenantId, userId, action: 'CATEGORY_CREATED', entityType: 'category', entityId: res.insertId });
  const rows = await db.query('SELECT * FROM categories WHERE id = ? AND restaurant_id = ?', [res.insertId, tenantId]);
  return rows[0];
}

async function updateCategory(tenantId, categoryId, payload, userId) {
  const existing = await db.query(
    'SELECT id FROM categories WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [categoryId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
  }
  await db.query(
    `UPDATE categories
     SET name = ?, name_hi = ?, name_mr = ?, description = ?, image_url = ?, display_order = ?, is_active = ?
     WHERE id = ? AND restaurant_id = ?`,
    [
      payload.name,
      payload.nameHi || null,
      payload.nameMr || null,
      payload.description || null,
      payload.imageUrl || null,
      payload.displayOrder ?? 0,
      payload.isActive ? 1 : 0,
      categoryId,
      tenantId
    ]
  );
  await logAudit({ restaurantId: tenantId, userId, action: 'CATEGORY_UPDATED', entityType: 'category', entityId: categoryId });
  const rows = await db.query('SELECT * FROM categories WHERE id = ? AND restaurant_id = ?', [categoryId, tenantId]);
  return rows[0];
}

async function deleteCategory(tenantId, categoryId, userId) {
  const existing = await db.query(
    'SELECT id FROM categories WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [categoryId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Category not found', 'CATEGORY_NOT_FOUND');
  }
  const activeItems = await db.query(
    'SELECT COUNT(*) AS cnt FROM food_items WHERE restaurant_id = ? AND category_id = ? AND deleted_at IS NULL',
    [tenantId, categoryId]
  );
  if (Number(activeItems[0].cnt) > 0) {
    throw new ApiError(400, 'Cannot delete a category that still has food items. Reassign or remove items first.', 'CATEGORY_HAS_ITEMS');
  }
  await db.query('UPDATE categories SET deleted_at = NOW(), is_active = 0 WHERE id = ? AND restaurant_id = ?', [categoryId, tenantId]);
  await logAudit({ restaurantId: tenantId, userId, action: 'CATEGORY_DELETED', entityType: 'category', entityId: categoryId });
}

async function listFoodItems(tenantId, { categoryId = '', search = '' } = {}) {
  const conditions = ['fi.restaurant_id = ?', 'fi.deleted_at IS NULL'];
  const params = [tenantId];

  if (categoryId) {
    conditions.push('fi.category_id = ?');
    params.push(Number(categoryId));
  }
  if (search) {
    conditions.push('(fi.name LIKE ? OR fi.description LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }

  return db.query(
    `SELECT fi.*, c.name AS category_name
     FROM food_items fi
     INNER JOIN categories c ON c.id = fi.category_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.display_order ASC, fi.display_order ASC, fi.id ASC`,
    params
  );
}

async function createFoodItem(tenantId, payload, userId) {
  const cats = await db.query(
    'SELECT id FROM categories WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [payload.categoryId, tenantId]
  );
  if (!cats.length) {
    throw new ApiError(400, 'Selected category does not belong to this restaurant', 'INVALID_CATEGORY');
  }

  const res = await db.query(
    `INSERT INTO food_items (
      restaurant_id, category_id, name, name_hi, name_mr,
      description, description_hi, description_mr,
      price, is_veg, is_available, is_featured, is_popular,
      prep_time_minutes, stock_quantity, image_url, display_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      tenantId,
      payload.categoryId,
      payload.name,
      payload.nameHi || null,
      payload.nameMr || null,
      payload.description || null,
      payload.descriptionHi || null,
      payload.descriptionMr || null,
      payload.price,
      payload.isVeg ? 1 : 0,
      payload.isAvailable ? 1 : 0,
      payload.isFeatured ? 1 : 0,
      payload.isPopular ? 1 : 0,
      payload.prepTimeMinutes ?? 15,
      payload.stockQuantity === undefined ? null : payload.stockQuantity,
      payload.imageUrl || null,
      payload.displayOrder ?? 0
    ]
  );

  if (payload.imageUrl) {
    await db.query(
      'INSERT INTO food_images (restaurant_id, food_item_id, image_url, is_primary, sort_order) VALUES (?, ?, ?, 1, 1)',
      [tenantId, res.insertId, payload.imageUrl]
    );
  }

  await logAudit({ restaurantId: tenantId, userId, action: 'FOOD_ITEM_CREATED', entityType: 'food_item', entityId: res.insertId });
  const rows = await db.query(
    `SELECT fi.*, c.name AS category_name FROM food_items fi INNER JOIN categories c ON c.id = fi.category_id WHERE fi.id = ? AND fi.restaurant_id = ?`,
    [res.insertId, tenantId]
  );
  return rows[0];
}

async function updateFoodItem(tenantId, foodId, payload, userId) {
  const existing = await db.query(
    'SELECT id FROM food_items WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [foodId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Food item not found', 'FOOD_ITEM_NOT_FOUND');
  }
  const cats = await db.query(
    'SELECT id FROM categories WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [payload.categoryId, tenantId]
  );
  if (!cats.length) {
    throw new ApiError(400, 'Selected category does not belong to this restaurant', 'INVALID_CATEGORY');
  }

  await db.query(
    `UPDATE food_items
     SET category_id = ?, name = ?, name_hi = ?, name_mr = ?,
         description = ?, description_hi = ?, description_mr = ?,
         price = ?, is_veg = ?, is_available = ?, is_featured = ?, is_popular = ?,
         prep_time_minutes = ?, stock_quantity = ?, image_url = ?, display_order = ?
     WHERE id = ? AND restaurant_id = ?`,
    [
      payload.categoryId,
      payload.name,
      payload.nameHi || null,
      payload.nameMr || null,
      payload.description || null,
      payload.descriptionHi || null,
      payload.descriptionMr || null,
      payload.price,
      payload.isVeg ? 1 : 0,
      payload.isAvailable ? 1 : 0,
      payload.isFeatured ? 1 : 0,
      payload.isPopular ? 1 : 0,
      payload.prepTimeMinutes ?? 15,
      payload.stockQuantity === undefined ? null : payload.stockQuantity,
      payload.imageUrl || null,
      payload.displayOrder ?? 0,
      foodId,
      tenantId
    ]
  );

  await logAudit({ restaurantId: tenantId, userId, action: 'FOOD_ITEM_UPDATED', entityType: 'food_item', entityId: foodId });
  const rows = await db.query(
    `SELECT fi.*, c.name AS category_name FROM food_items fi INNER JOIN categories c ON c.id = fi.category_id WHERE fi.id = ? AND fi.restaurant_id = ?`,
    [foodId, tenantId]
  );
  return rows[0];
}

async function deleteFoodItem(tenantId, foodId, userId) {
  const existing = await db.query(
    'SELECT id FROM food_items WHERE id = ? AND restaurant_id = ? AND deleted_at IS NULL LIMIT 1',
    [foodId, tenantId]
  );
  if (!existing.length) {
    throw new ApiError(404, 'Food item not found', 'FOOD_ITEM_NOT_FOUND');
  }
  await db.query('UPDATE food_items SET deleted_at = NOW(), is_available = 0 WHERE id = ? AND restaurant_id = ?', [foodId, tenantId]);
  await logAudit({ restaurantId: tenantId, userId, action: 'FOOD_ITEM_DELETED', entityType: 'food_item', entityId: foodId });
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listFoodItems,
  createFoodItem,
  updateFoodItem,
  deleteFoodItem
};
