const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const customersService = require('./customers.service');

const createCustomer = asyncHandler(async (req, res) => {
  const data = await customersService.createCustomer(req.body, req.user, req);
  return sendCreated(res, 'Customer created', data);
});

const getCustomers = asyncHandler(async (req, res) => {
  const result = await customersService.listCustomers(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Customers fetched', data: result.items, meta: result.meta });
});

const getCustomer = asyncHandler(async (req, res) => {
  const data = await customersService.getCustomerById(req.params.id);
  return sendSuccess(res, { message: 'Customer fetched', data });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const data = await customersService.updateCustomer(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Customer updated', data });
});

const getOutstanding = asyncHandler(async (req, res) => {
  const data = await customersService.getCustomerOutstanding(req.params.id);
  return sendSuccess(res, { message: 'Customer outstanding summary fetched', data });
});

const getSalesHistory = asyncHandler(async (req, res) => {
  const data = await customersService.getCustomerSalesHistory(req.params.id);
  return sendSuccess(res, { message: 'Customer sales history fetched', data });
});

module.exports = {
  createCustomer,
  getCustomers,
  getCustomer,
  updateCustomer,
  getOutstanding,
  getSalesHistory,
};
