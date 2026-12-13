const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./mandals.controller');
const {
  createMandalSchema,
  updateMandalSchema,
  assignCustomersSchema,
  mandalCustomerParamsSchema,
} = require('./mandals.validation');

const router = express.Router();

router.use(authenticate);

router.get('/summaries', requirePermissions(perm(MODULES.MANDALS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getAllSummaries);
router.get('/', requirePermissions(perm(MODULES.MANDALS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getMandals);
router.post('/', requirePermissions(perm(MODULES.MANDALS, ACTIONS.CREATE)), validate({ body: createMandalSchema }), controller.createMandal);
router.get('/:id', requirePermissions(perm(MODULES.MANDALS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getMandal);
router.patch('/:id', requirePermissions(perm(MODULES.MANDALS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateMandalSchema }), controller.updateMandal);
router.put('/:id', requirePermissions(perm(MODULES.MANDALS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateMandalSchema }), controller.updateMandal);

router.get('/:id/customers', requirePermissions(perm(MODULES.MANDALS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getMandalCustomers);
router.post('/:id/customers', requirePermissions(perm(MODULES.MANDALS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: assignCustomersSchema }), controller.assignCustomers);
router.delete('/:id/customers/:customerId', requirePermissions(perm(MODULES.MANDALS, ACTIONS.UPDATE)), validate({ params: mandalCustomerParamsSchema }), controller.removeCustomer);
router.get('/:id/summary', requirePermissions(perm(MODULES.MANDALS, ACTIONS.READ)), validate({ params: objectIdParamSchema, query: paginationQuerySchema }), controller.getMandalSummary);

module.exports = router;
