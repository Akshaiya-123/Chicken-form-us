const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./mandalSales.controller');
const {
  createMandalSaleSchema,
  updateMandalSaleSchema,
  cancelSaleSchema,
  createReturnSchema,
  listMandalSalesQuerySchema,
} = require('./mandalSales.validation');

const router = express.Router();

router.use(authenticate);

router.get('/returns', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.READ)), validate({ query: listMandalSalesQuerySchema }), controller.getReturns);
router.post('/returns', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.CREATE)), validate({ body: createReturnSchema }), controller.createReturn);

router.get('/', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.READ)), validate({ query: listMandalSalesQuerySchema }), controller.getSales);
router.post('/', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.CREATE)), validate({ body: createMandalSaleSchema }), controller.createSale);
router.get('/:id', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getSale);
router.patch('/:id', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateMandalSaleSchema }), controller.updateSale);
router.post('/:id/cancel', requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: cancelSaleSchema }), controller.cancelSale);

module.exports = router;
