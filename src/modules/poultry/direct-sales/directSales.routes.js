const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./directSales.controller');
const {
  createDirectSaleSchema,
  updateDirectSaleSchema,
  cancelDirectSaleSchema,
  listDirectSalesQuerySchema,
} = require('./directSales.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.DIRECT_SALES, ACTIONS.READ)), validate({ query: listDirectSalesQuerySchema }), controller.getSales);
router.post('/', requirePermissions(perm(MODULES.DIRECT_SALES, ACTIONS.CREATE)), validate({ body: createDirectSaleSchema }), controller.createSale);
router.get('/:id', requirePermissions(perm(MODULES.DIRECT_SALES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getSale);
router.patch('/:id', requirePermissions(perm(MODULES.DIRECT_SALES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateDirectSaleSchema }), controller.updateSale);
router.post('/:id/cancel', requirePermissions(perm(MODULES.DIRECT_SALES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: cancelDirectSaleSchema }), controller.cancelSale);

module.exports = router;
