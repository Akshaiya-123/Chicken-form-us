const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./medicines.controller');
const {
  createMedicineSchema,
  updateMedicineSchema,
  listMedicineQuerySchema,
} = require('./medicines.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_MEDICINES, ACTIONS.READ)), validate({ query: listMedicineQuerySchema }), controller.getMedicines);
router.post('/', requirePermissions(perm(MODULES.FEED_MEDICINES, ACTIONS.CREATE)), validate({ body: createMedicineSchema }), controller.createMedicine);
router.get('/:id', requirePermissions(perm(MODULES.FEED_MEDICINES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getMedicine);
router.patch('/:id', requirePermissions(perm(MODULES.FEED_MEDICINES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateMedicineSchema }), controller.updateMedicine);
router.put('/:id', requirePermissions(perm(MODULES.FEED_MEDICINES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateMedicineSchema }), controller.updateMedicine);

module.exports = router;
