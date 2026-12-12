const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./purchases.controller');
const {
  createPurchaseSchema,
  updatePurchaseSchema,
  listPurchaseQuerySchema,
} = require('./purchases.validation');
const { purchaseWeighmentSchema } = require('../weighments/weighments.validation');
const { purchaseQualityCheckSchema } = require('../quality-checks/qualityChecks.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_PURCHASES, ACTIONS.READ)), validate({ query: listPurchaseQuerySchema }), controller.getPurchases);
router.post('/', requirePermissions(perm(MODULES.FEED_PURCHASES, ACTIONS.CREATE)), validate({ body: createPurchaseSchema }), controller.createPurchase);
router.get('/:id', requirePermissions(perm(MODULES.FEED_PURCHASES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getPurchase);
router.patch('/:id', requirePermissions(perm(MODULES.FEED_PURCHASES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updatePurchaseSchema }), controller.updatePurchase);
router.post('/:id/submit', requirePermissions(perm(MODULES.FEED_PURCHASES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema }), controller.submitPurchase);
router.post('/:id/weighment', requirePermissions(perm(MODULES.FEED_WEIGHMENTS, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: purchaseWeighmentSchema }), controller.recordPurchaseWeighment);
router.post('/:id/quality-check', requirePermissions(perm(MODULES.FEED_QUALITY, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: purchaseQualityCheckSchema }), controller.recordPurchaseQualityCheck);
router.post('/:id/finalize', requirePermissions(perm(MODULES.FEED_PURCHASES, ACTIONS.APPROVE)), validate({ params: objectIdParamSchema }), controller.finalizePurchase);

module.exports = router;
