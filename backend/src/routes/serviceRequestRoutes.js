const express = require('express');
const serviceRequestController = require('../controllers/serviceRequestController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updateServiceRequestStatusSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/', requirePermissions('service_requests:view'), serviceRequestController.listServiceRequests);
router.patch(
  '/:id/status',
  requirePermissions('service_requests:manage'),
  validate(updateServiceRequestStatusSchema),
  serviceRequestController.updateStatus
);

module.exports = router;
