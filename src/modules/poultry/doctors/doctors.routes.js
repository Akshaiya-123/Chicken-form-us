const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./doctors.controller');
const { createDoctorSchema, updateDoctorSchema, addVisitSchema } = require('./doctors.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getDoctors);
router.post('/', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.CREATE)), validate({ body: createDoctorSchema }), controller.createDoctor);
router.get('/:id', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getDoctor);
router.patch('/:id', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateDoctorSchema }), controller.updateDoctor);
router.put('/:id', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateDoctorSchema }), controller.updateDoctor);
router.post('/:id/visits', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: addVisitSchema }), controller.addVisit);
router.get('/:id/visits', requirePermissions(perm(MODULES.DOCTORS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getVisits);

module.exports = router;
