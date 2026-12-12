const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./vaccines.controller');
const { createVaccinationSchema, listVaccinationQuerySchema } = require('./vaccines.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.VACCINES, ACTIONS.READ)), validate({ query: listVaccinationQuerySchema }), controller.getVaccinations);
router.post('/', requirePermissions(perm(MODULES.VACCINES, ACTIONS.CREATE)), validate({ body: createVaccinationSchema }), controller.recordVaccination);
router.get('/:id', requirePermissions(perm(MODULES.VACCINES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getVaccination);

module.exports = router;
