const express = require('express');
const tableController = require('../controllers/tableController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { tableSchema, tableStatusSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/', requirePermissions('tables:manage'), tableController.listTables);
router.post('/', requirePermissions('tables:manage'), validate(tableSchema), tableController.createTable);
router.put('/:id', requirePermissions('tables:manage'), validate(tableSchema), tableController.updateTable);
router.patch('/:id/status', requirePermissions('orders:read'), validate(tableStatusSchema), tableController.updateTableStatus);
router.delete('/:id', requirePermissions('tables:manage'), tableController.deleteTable);
router.post('/:id/qr/regenerate', requirePermissions('tables:manage'), tableController.regenerateQr);
router.get('/:id/qr/png', requirePermissions('tables:manage'), tableController.downloadQrPng);
router.get('/:id/qr/pdf', requirePermissions('tables:manage'), tableController.downloadQrPdf);

module.exports = router;
