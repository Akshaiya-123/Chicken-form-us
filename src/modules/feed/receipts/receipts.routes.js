const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./receipts.controller');
const { createSupplierPaymentSchema, listSupplierPaymentsQuerySchema } = require('./receipts.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_RECEIPTS, ACTIONS.READ)), validate({ query: listSupplierPaymentsQuerySchema }), controller.getPayments);
router.post('/', requirePermissions(perm(MODULES.FEED_RECEIPTS, ACTIONS.CREATE)), validate({ body: createSupplierPaymentSchema }), controller.createPayment);

module.exports = router;
