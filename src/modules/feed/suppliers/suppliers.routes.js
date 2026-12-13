const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./suppliers.controller');
const { createSupplierSchema, updateSupplierSchema } = require('./suppliers.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_SUPPLIERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getSuppliers);
router.post('/', requirePermissions(perm(MODULES.FEED_SUPPLIERS, ACTIONS.CREATE)), validate({ body: createSupplierSchema }), controller.createSupplier);
router.get('/:id', requirePermissions(perm(MODULES.FEED_SUPPLIERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getSupplier);
router.patch('/:id', requirePermissions(perm(MODULES.FEED_SUPPLIERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateSupplierSchema }), controller.updateSupplier);
router.put('/:id', requirePermissions(perm(MODULES.FEED_SUPPLIERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateSupplierSchema }), controller.updateSupplier);
router.get('/:id/financials', requirePermissions(perm(MODULES.FEED_SUPPLIERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getSupplierFinancials);

module.exports = router;
