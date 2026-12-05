const express = require('express');
const publicMenuController = require('../controllers/publicMenuController');
const { validate } = require('../middleware/validate');
const { publicOrderLimiter } = require('../middleware/rateLimiters');
const { placeOrderSchema, createServiceRequestSchema } = require('../validators/schemas');

const router = express.Router();

router.get('/menu/:restaurantSlug/:tableToken', publicMenuController.getMenu);
router.post('/orders', publicOrderLimiter, validate(placeOrderSchema), publicMenuController.placeOrder);
router.get('/orders/:restaurantSlug/:tableToken', publicMenuController.listTableOrders);
router.get('/orders/:restaurantSlug/:tableToken/:orderNumber', publicMenuController.getOrder);
router.post('/service-requests', publicOrderLimiter, validate(createServiceRequestSchema), publicMenuController.createServiceRequest);
router.get('/service-requests/:restaurantSlug/:tableToken', publicMenuController.listServiceRequests);

module.exports = router;
