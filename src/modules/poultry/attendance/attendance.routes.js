const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./attendance.controller');
const {
  createEmployeeSchema,
  updateEmployeeSchema,
  markAttendanceSchema,
  attendanceQuerySchema,
} = require('./attendance.validation');

const router = express.Router();

router.use(authenticate);

router.get('/employees', requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getEmployees);
router.post('/employees', requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.CREATE)), validate({ body: createEmployeeSchema }), controller.createEmployee);
router.patch('/employees/:id', requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateEmployeeSchema }), controller.updateEmployee);

router.post('/', requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.CREATE)), validate({ body: markAttendanceSchema }), controller.markAttendance);
router.get('/', requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.READ)), validate({ query: attendanceQuerySchema }), controller.getHistory);

module.exports = router;
