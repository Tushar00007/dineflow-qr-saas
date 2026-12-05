const asyncHandler = require('../utils/asyncHandler');
const superAdminService = require('../services/superAdminService');

const getAnalytics = asyncHandler(async (req, res) => {
  const data = await superAdminService.getPlatformAnalytics();
  res.json({ success: true, data });
});

const listRestaurants = asyncHandler(async (req, res) => {
  const data = await superAdminService.listRestaurants(req.query);
  res.json({ success: true, data });
});

const createRestaurant = asyncHandler(async (req, res) => {
  const data = await superAdminService.createRestaurant(req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Restaurant tenant created successfully' });
});

const updateRestaurantStatus = asyncHandler(async (req, res) => {
  const data = await superAdminService.updateRestaurantStatus(req.params.id, req.body.isActive, req.user.id);
  res.json({ success: true, data, message: 'Restaurant status updated' });
});

const listPlans = asyncHandler(async (req, res) => {
  const data = await superAdminService.listPlans();
  res.json({ success: true, data });
});

const createPlan = asyncHandler(async (req, res) => {
  const data = await superAdminService.createPlan(req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Subscription plan created' });
});

const updateSubscription = asyncHandler(async (req, res) => {
  const data = await superAdminService.updateSubscription(req.params.restaurantId, req.body, req.user.id);
  res.json({ success: true, data, message: 'Subscription updated successfully' });
});

module.exports = {
  getAnalytics,
  listRestaurants,
  createRestaurant,
  updateRestaurantStatus,
  listPlans,
  createPlan,
  updateSubscription
};
