const express = require('express');
const menuController = require('../controllers/menuController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createUploadMiddleware } = require('../middleware/upload');
const { categorySchema, foodItemSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/categories', requirePermissions('menu:manage'), menuController.listCategories);
router.post('/categories', requirePermissions('menu:manage'), validate(categorySchema), menuController.createCategory);
router.put('/categories/:id', requirePermissions('menu:manage'), validate(categorySchema), menuController.updateCategory);
router.delete('/categories/:id', requirePermissions('menu:manage'), menuController.deleteCategory);

router.get('/food-items', requirePermissions('menu:manage'), menuController.listFoodItems);
router.post('/food-items', requirePermissions('menu:manage'), validate(foodItemSchema), menuController.createFoodItem);
router.put('/food-items/:id', requirePermissions('menu:manage'), validate(foodItemSchema), menuController.updateFoodItem);
router.delete('/food-items/:id', requirePermissions('menu:manage'), menuController.deleteFoodItem);

router.post(
  '/upload/:folder',
  requirePermissions('menu:manage'),
  (req, res, next) => createUploadMiddleware(req.params.folder).single('image')(req, res, next),
  menuController.uploadImage
);

module.exports = router;
