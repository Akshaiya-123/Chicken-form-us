const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./growers.controller');
const batchTransfersController = require('../batch-transfers/batchTransfers.controller');
const { splitTransferSchema } = require('../batch-transfers/batchTransfers.validation');
const {
  transferFromChickSchema,
  categorizeGrowerSchema,
  growerMortalitySchema,
} = require('./growers.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.GROWERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getGrowers);
router.get('/transfers', requirePermissions(perm(MODULES.BATCH_TRANSFERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), batchTransfersController.getTransfers);
router.post('/transfer-from-chick', requirePermissions(perm(MODULES.GROWERS, ACTIONS.CREATE)), validate({ body: transferFromChickSchema }), controller.transferFromChick);
router.post('/transfer-to-layer', requirePermissions(perm(MODULES.BATCH_TRANSFERS, ACTIONS.CREATE)), validate({ body: splitTransferSchema }), batchTransfersController.splitAndTransfer);
router.get('/:id', requirePermissions(perm(MODULES.GROWERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getGrower);
router.patch('/:id/categorize', requirePermissions(perm(MODULES.GROWERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: categorizeGrowerSchema }), controller.categorizeGrower);
router.post('/:id/mortality', requirePermissions(perm(MODULES.GROWERS, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: growerMortalitySchema }), controller.recordMortality);
router.get('/:id/survival', requirePermissions(perm(MODULES.GROWERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getSurvival);
router.get('/:id/history', requirePermissions(perm(MODULES.GROWERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getHistory);

module.exports = router;
