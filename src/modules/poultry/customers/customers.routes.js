const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./customers.controller');
const {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomerQuerySchema,
} = require('./customers.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.READ)), validate({ query: listCustomerQuerySchema }), controller.getCustomers);
router.post('/', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.CREATE)), validate({ body: createCustomerSchema }), controller.createCustomer);
router.get('/:id', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getCustomer);
router.patch('/:id', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateCustomerSchema }), controller.updateCustomer);
router.put('/:id', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateCustomerSchema }), controller.updateCustomer);
router.get('/:id/outstanding', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getOutstanding);
router.get('/:id/sales-history', requirePermissions(perm(MODULES.CUSTOMERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getSalesHistory);

module.exports = router;
