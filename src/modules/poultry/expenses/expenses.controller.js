const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const expensesService = require('./expenses.service');

const createExpense = asyncHandler(async (req, res) => {
  const data = await expensesService.createExpense(req.body, req.user, req);
  return sendCreated(res, 'Expense added', data);
});

const getExpenses = asyncHandler(async (req, res) => {
  const result = await expensesService.listExpenses(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Expenses fetched', data: result.items, meta: result.meta });
});

const getExpense = asyncHandler(async (req, res) => {
  const data = await expensesService.getExpenseById(req.params.id);
  return sendSuccess(res, { message: 'Expense fetched', data });
});

const updateExpense = asyncHandler(async (req, res) => {
  const data = await expensesService.updateExpense(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Expense updated', data });
});

const getCategories = asyncHandler(async (_req, res) => {
  const data = await expensesService.getExpenseCategories();
  return sendSuccess(res, { message: 'Expense categories fetched', data });
});

const getReport = asyncHandler(async (req, res) => {
  const data = await expensesService.getExpenseSummaryReport(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Expense report fetched', data });
});

module.exports = {
  createExpense,
  getExpenses,
  getExpense,
  updateExpense,
  getCategories,
  getReport,
};
