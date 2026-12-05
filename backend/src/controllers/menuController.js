const asyncHandler = require('../utils/asyncHandler');
const menuService = require('../services/menuService');
const ApiError = require('../utils/apiError');

const listCategories = asyncHandler(async (req, res) => {
  const data = await menuService.listCategories(req.tenantId);
  res.json({ success: true, data });
});

const createCategory = asyncHandler(async (req, res) => {
  const data = await menuService.createCategory(req.tenantId, req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Category created' });
});

const updateCategory = asyncHandler(async (req, res) => {
  const data = await menuService.updateCategory(req.tenantId, req.params.id, req.body, req.user.id);
  res.json({ success: true, data, message: 'Category updated' });
});

const deleteCategory = asyncHandler(async (req, res) => {
  await menuService.deleteCategory(req.tenantId, req.params.id, req.user.id);
  res.json({ success: true, message: 'Category deleted' });
});

const listFoodItems = asyncHandler(async (req, res) => {
  const data = await menuService.listFoodItems(req.tenantId, req.query);
  res.json({ success: true, data });
});

const createFoodItem = asyncHandler(async (req, res) => {
  const data = await menuService.createFoodItem(req.tenantId, req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Food item created' });
});

const updateFoodItem = asyncHandler(async (req, res) => {
  const data = await menuService.updateFoodItem(req.tenantId, req.params.id, req.body, req.user.id);
  res.json({ success: true, data, message: 'Food item updated' });
});

const deleteFoodItem = asyncHandler(async (req, res) => {
  await menuService.deleteFoodItem(req.tenantId, req.params.id, req.user.id);
  res.json({ success: true, message: 'Food item deleted' });
});

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please select an image file to upload', 'NO_FILE');
  }
  const folder = ['categories', 'foods', 'restaurants'].includes(req.params.folder) ? req.params.folder : 'foods';
  res.status(201).json({
    success: true,
    data: {
      url: `/uploads/${folder}/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size
    },
    message: 'Image uploaded successfully'
  });
});

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listFoodItems,
  createFoodItem,
  updateFoodItem,
  deleteFoodItem,
  uploadImage
};
