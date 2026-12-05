const asyncHandler = require('../utils/asyncHandler');
const publicMenuService = require('../services/publicMenuService');

const getMenu = asyncHandler(async (req, res) => {
  const { restaurantSlug, tableToken } = req.params;
  const data = await publicMenuService.getMenuByQr(restaurantSlug, tableToken);
  res.json({ success: true, data });
});

const placeOrder = asyncHandler(async (req, res) => {
  const { order, duplicatePrevented } = await publicMenuService.placeCustomerOrder(req.body);
  res.status(duplicatePrevented ? 200 : 201).json({
    success: true,
    duplicatePrevented,
    data: order,
    message: duplicatePrevented ? 'Order already submitted' : 'Order placed successfully'
  });
});

const getOrder = asyncHandler(async (req, res) => {
  const { restaurantSlug, tableToken, orderNumber } = req.params;
  const data = await publicMenuService.getCustomerOrder(restaurantSlug, tableToken, orderNumber);
  res.json({ success: true, data });
});

const listTableOrders = asyncHandler(async (req, res) => {
  const { restaurantSlug, tableToken } = req.params;
  const data = await publicMenuService.listCustomerTableOrders(restaurantSlug, tableToken);
  res.json({ success: true, data });
});

const createServiceRequest = asyncHandler(async (req, res) => {
  const data = await publicMenuService.createCustomerServiceRequest(req.body);
  res.status(201).json({
    success: true,
    data,
    message: 'Service request sent to restaurant staff'
  });
});

const listServiceRequests = asyncHandler(async (req, res) => {
  const { restaurantSlug, tableToken } = req.params;
  const data = await publicMenuService.listCustomerServiceRequests(restaurantSlug, tableToken);
  res.json({ success: true, data });
});

module.exports = {
  getMenu,
  placeOrder,
  getOrder,
  listTableOrders,
  createServiceRequest,
  listServiceRequests
};
