const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');

const login = asyncHandler(async (req, res) => {
  const data = await authService.login({
    ...req.body,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent']
  });
  res.json({ success: true, data });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

const updateProfile = asyncHandler(async (req, res) => {
  const updated = await authService.updateProfile(req.user.id, req.body);
  res.json({ success: true, data: updated, message: 'Profile updated successfully' });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  res.json({ success: true, message: 'Password updated successfully' });
});

module.exports = {
  login,
  getMe,
  updateProfile,
  changePassword
};
