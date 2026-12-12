const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./receipts.controller');
const {
  createReceiptSchema,
  listReceiptsQuerySchema,
  customerIdParamSchema,
} = require('./receipts.validation');

const router = express.Router();

router.use(authenticate);

router.get('/credit-sales', requirePermissions(perm(MODULES.RECEIPTS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getCreditSales);
router.get('/customer/:customerId/outstanding', requirePermissions(perm(MODULES.RECEIPTS, ACTIONS.READ)), validate({ params: customerIdParamSchema }), controller.getCustomerOutstanding);
router.get('/', requirePermissions(perm(MODULES.RECEIPTS, ACTIONS.READ)), validate({ query: listReceiptsQuerySchema }), controller.getReceipts);
router.post('/', requirePermissions(perm(MODULES.RECEIPTS, ACTIONS.CREATE)), validate({ body: createReceiptSchema }), controller.createReceipt);

module.exports = router;
