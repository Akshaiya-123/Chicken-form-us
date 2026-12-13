const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./chicks.controller');
const {
  createChickBatchSchema,
  updateChickBatchSchema,
  recordMortalitySchema,
} = require('./chicks.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.CHICKS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getChickBatches);
router.post('/', requirePermissions(perm(MODULES.CHICKS, ACTIONS.CREATE)), validate({ body: createChickBatchSchema }), controller.createChickBatch);
router.get('/:id', requirePermissions(perm(MODULES.CHICKS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getChickBatch);
router.patch('/:id', requirePermissions(perm(MODULES.CHICKS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateChickBatchSchema }), controller.updateChickBatch);
router.put('/:id', requirePermissions(perm(MODULES.CHICKS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateChickBatchSchema }), controller.updateChickBatch);
router.post('/:id/mortality', requirePermissions(perm(MODULES.CHICKS, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: recordMortalitySchema }), controller.recordMortality);
router.get('/:id/mortality', requirePermissions(perm(MODULES.CHICKS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getMortalityHistory);
router.get('/:id/balance', requirePermissions(perm(MODULES.CHICKS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getBalance);

module.exports = router;
