const express = require('express');
const superAdminController = require('../controllers/superAdminController');
const { authenticate, requireRoles } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createRestaurantSchema,
  updateRestaurantStatusSchema,
  updateSubscriptionSchema,
  createPlanSchema
} = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, requireRoles('super_admin'));

router.get('/analytics', superAdminController.getAnalytics);
router.get('/restaurants', superAdminController.listRestaurants);
router.post('/restaurants', validate(createRestaurantSchema), superAdminController.createRestaurant);
router.patch('/restaurants/:id/status', validate(updateRestaurantStatusSchema), superAdminController.updateRestaurantStatus);
router.get('/plans', superAdminController.listPlans);
router.post('/plans', validate(createPlanSchema), superAdminController.createPlan);
router.put('/subscriptions/:restaurantId', validate(updateSubscriptionSchema), superAdminController.updateSubscription);

module.exports = router;
