const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./expenses.controller');
const { createExpenseSchema, updateExpenseSchema, listExpenseQuerySchema } = require('./expenses.validation');

const router = express.Router();

router.use(authenticate);

router.get('/categories', requirePermissions(perm(MODULES.EXPENSES, ACTIONS.READ)), controller.getCategories);
router.get('/report', requirePermissions(perm(MODULES.EXPENSES, ACTIONS.READ)), validate({ query: listExpenseQuerySchema }), controller.getReport);
router.get('/', requirePermissions(perm(MODULES.EXPENSES, ACTIONS.READ)), validate({ query: listExpenseQuerySchema }), controller.getExpenses);
router.post('/', requirePermissions(perm(MODULES.EXPENSES, ACTIONS.CREATE)), validate({ body: createExpenseSchema }), controller.createExpense);
router.get('/:id', requirePermissions(perm(MODULES.EXPENSES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getExpense);
router.patch('/:id', requirePermissions(perm(MODULES.EXPENSES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateExpenseSchema }), controller.updateExpense);

module.exports = router;
