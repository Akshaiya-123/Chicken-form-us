const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./eggProduction.controller');
const {
  singleProductionSchema,
  consolidatedEntrySchema,
  updateProductionSchema,
  listProductionQuerySchema,
} = require('./eggProduction.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.EGG_PRODUCTION, ACTIONS.READ)), validate({ query: listProductionQuerySchema }), controller.getProductions);
router.post('/', requirePermissions(perm(MODULES.EGG_PRODUCTION, ACTIONS.CREATE)), validate({ body: singleProductionSchema }), controller.createProduction);
router.post('/bulk', requirePermissions(perm(MODULES.EGG_PRODUCTION, ACTIONS.CREATE)), validate({ body: consolidatedEntrySchema }), controller.createConsolidated);
router.post('/daily-consolidated', requirePermissions(perm(MODULES.EGG_PRODUCTION, ACTIONS.CREATE)), validate({ body: consolidatedEntrySchema }), controller.createConsolidated);
router.get('/:id', requirePermissions(perm(MODULES.EGG_PRODUCTION, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getProduction);
router.patch('/:id', requirePermissions(perm(MODULES.EGG_PRODUCTION, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateProductionSchema }), controller.updateProduction);

module.exports = router;
