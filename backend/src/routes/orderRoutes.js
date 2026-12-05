const express = require('express');
const orderController = require('../controllers/orderController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updateOrderStatusSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/', requirePermissions('orders:read'), orderController.listOrders);
router.get('/:id', requirePermissions('orders:read'), orderController.getOrder);
router.patch('/:id/status', requirePermissions('orders:manage'), validate(updateOrderStatusSchema), orderController.updateOrderStatus);

module.exports = router;
