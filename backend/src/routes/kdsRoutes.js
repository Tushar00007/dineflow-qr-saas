const express = require('express');
const orderController = require('../controllers/orderController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updateOrderStatusSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/orders', requirePermissions('kds:view'), orderController.listKdsOrders);
router.patch('/orders/:id/status', requirePermissions('kds:update'), validate(updateOrderStatusSchema), orderController.updateKdsStatus);

module.exports = router;
