const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./eggStock.controller');
const {
  reverseProductivitySchema,
  adjustStockSchema,
  ledgerQuerySchema,
} = require('./eggStock.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.EGG_STOCK, ACTIONS.READ)), controller.getCurrentStock);
router.get('/history', requirePermissions(perm(MODULES.EGG_STOCK, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getStockHistory);
router.get('/ledger', requirePermissions(perm(MODULES.EGG_STOCK, ACTIONS.READ)), validate({ query: ledgerQuerySchema }), controller.getLedger);
router.get('/movements', requirePermissions(perm(MODULES.EGG_STOCK, ACTIONS.READ)), validate({ query: ledgerQuerySchema }), controller.getLedger);
router.post('/reverse-productivity', requirePermissions(perm(MODULES.EGG_STOCK, ACTIONS.UPDATE)), validate({ body: reverseProductivitySchema }), controller.recordReverseProductivity);
router.post('/adjust', requirePermissions(perm(MODULES.EGG_STOCK, ACTIONS.UPDATE)), validate({ body: adjustStockSchema }), controller.adjustStock);

module.exports = router;
