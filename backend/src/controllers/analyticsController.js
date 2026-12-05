const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');

const getDashboard = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDashboardData(req.tenantId);
  res.json({ success: true, data });
});

const getAssignableStaff = asyncHandler(async (req, res) => {
  const data = await analyticsService.getAssignableStaff(req.tenantId);
  res.json({ success: true, data });
});

const getReports = asyncHandler(async (req, res) => {
  const data = await analyticsService.getReports(req.tenantId, req.query);
  res.json({ success: true, data });
});

const exportReportsCsv = asyncHandler(async (req, res) => {
  const csv = await analyticsService.exportReportsCsv(req.tenantId, req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="restaurant-report-${Date.now()}.csv"`);
  res.send(csv);
});

const listCustomers = asyncHandler(async (req, res) => {
  const data = await analyticsService.listCustomers(req.tenantId, req.query);
  res.json({ success: true, data });
});

const getSettings = asyncHandler(async (req, res) => {
  const data = await analyticsService.getSettings(req.tenantId);
  res.json({ success: true, data });
});

const updateSettings = asyncHandler(async (req, res) => {
  const data = await analyticsService.updateSettings(req.tenantId, req.body, req.user.id);
  res.json({ success: true, data, message: 'Restaurant settings saved' });
});

module.exports = {
  getDashboard,
  getAssignableStaff,
  getReports,
  exportReportsCsv,
  listCustomers,
  getSettings,
  updateSettings
};
