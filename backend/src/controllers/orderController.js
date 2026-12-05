const asyncHandler = require('../utils/asyncHandler');
const orderService = require('../services/orderService');

const listOrders = asyncHandler(async (req, res) => {
  const data = await orderService.listOrders(req.tenantId, {
    ...req.query,
    activeOnly: req.query.activeOnly === 'true'
  });
  res.json({ success: true, data });
});

const getOrder = asyncHandler(async (req, res) => {
  const data = await orderService.getOrderById(req.tenantId, req.params.id);
  res.json({ success: true, data });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const data = await orderService.updateOrderStatus(req.tenantId, req.params.id, req.body, req.user, false);
  res.json({ success: true, data, message: `Order updated to ${req.body.status}` });
});

const listKdsOrders = asyncHandler(async (req, res) => {
  const data = await orderService.listKdsOrders(req.tenantId, req.query.status);
  res.json({ success: true, data });
});

const updateKdsStatus = asyncHandler(async (req, res) => {
  const data = await orderService.updateOrderStatus(req.tenantId, req.params.id, req.body, req.user, true);
  res.json({ success: true, data, message: `Kitchen status updated to ${req.body.status}` });
});

module.exports = {
  listOrders,
  getOrder,
  updateOrderStatus,
  listKdsOrders,
  updateKdsStatus
};
