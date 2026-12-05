const asyncHandler = require('../utils/asyncHandler');
const staffService = require('../services/staffService');

const listStaff = asyncHandler(async (req, res) => {
  const data = await staffService.listStaff(req.tenantId);
  res.json({ success: true, data });
});

const listRoles = asyncHandler(async (_req, res) => {
  const data = await staffService.listAssignableRoles();
  res.json({ success: true, data });
});

const createStaff = asyncHandler(async (req, res) => {
  const data = await staffService.createStaff(req.tenantId, req.body, req.user);
  res.status(201).json({ success: true, data, message: 'Staff account created' });
});

const updateStaff = asyncHandler(async (req, res) => {
  const data = await staffService.updateStaff(req.tenantId, req.params.id, req.body, req.user);
  res.json({ success: true, data, message: 'Staff account updated' });
});

const resetPassword = asyncHandler(async (req, res) => {
  await staffService.resetStaffPassword(req.tenantId, req.params.id, req.body.newPassword, req.user);
  res.json({ success: true, message: 'Staff password reset successfully' });
});

module.exports = {
  listStaff,
  listRoles,
  createStaff,
  updateStaff,
  resetPassword
};
