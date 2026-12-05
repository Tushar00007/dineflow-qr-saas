const asyncHandler = require('../utils/asyncHandler');
const serviceRequestService = require('../services/serviceRequestService');

const listServiceRequests = asyncHandler(async (req, res) => {
  const data = await serviceRequestService.listServiceRequests(req.tenantId, req.query);
  res.json({ success: true, data });
});

const updateStatus = asyncHandler(async (req, res) => {
  const data = await serviceRequestService.updateServiceRequestStatus(req.tenantId, req.params.id, req.body, req.user);
  res.json({ success: true, data, message: 'Service request updated' });
});

module.exports = {
  listServiceRequests,
  updateStatus
};
