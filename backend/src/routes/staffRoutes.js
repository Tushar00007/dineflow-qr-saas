const express = require('express');
const staffController = require('../controllers/staffController');
const { authenticate, enforceTenantIsolation, requirePermissions } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createStaffSchema, updateStaffSchema, resetStaffPasswordSchema } = require('../validators/schemas');

const router = express.Router();

router.use(authenticate, enforceTenantIsolation);

router.get('/roles', requirePermissions('staff:manage'), staffController.listRoles);
router.get('/', requirePermissions('staff:manage'), staffController.listStaff);
router.post('/', requirePermissions('staff:manage'), validate(createStaffSchema), staffController.createStaff);
router.put('/:id', requirePermissions('staff:manage'), validate(updateStaffSchema), staffController.updateStaff);
router.patch('/:id/reset-password', requirePermissions('staff:manage'), validate(resetStaffPasswordSchema), staffController.resetPassword);

module.exports = router;
