const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { updateSettingsSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/dashboard', requirePermissions('dashboard:view'), analyticsController.getDashboard);
router.get('/dashboard/assignable-staff', requirePermissions('service_requests:manage'), analyticsController.getAssignableStaff);
router.get('/reports', requirePermissions('reports:view'), analyticsController.getReports);
router.get('/reports/export-csv', requirePermissions('reports:view'), analyticsController.exportReportsCsv);
router.get('/customers', requirePermissions('customers:view'), analyticsController.listCustomers);
router.get('/settings', requirePermissions('settings:manage'), analyticsController.getSettings);
router.put('/settings', requirePermissions('settings:manage'), validate(updateSettingsSchema), analyticsController.updateSettings);

module.exports = router;
