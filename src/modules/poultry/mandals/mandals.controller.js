const mongoose = require('mongoose');
const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const mandalsService = require('./mandals.service');

const createMandal = asyncHandler(async (req, res) => {
  const data = await mandalsService.createMandal(req.body, req.user, req);
  return sendCreated(res, 'Mandal created', data);
});

const updateMandal = asyncHandler(async (req, res) => {
  const data = await mandalsService.updateMandal(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Mandal updated', data });
});

const getMandals = asyncHandler(async (req, res) => {
  const result = await mandalsService.listMandals(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Mandals fetched', data: result.items, meta: result.meta });
});

const getMandal = asyncHandler(async (req, res) => {
  const data = await mandalsService.getMandalById(req.params.id);
  return sendSuccess(res, { message: 'Mandal fetched', data });
});

const assignCustomers = asyncHandler(async (req, res) => {
  const data = await mandalsService.assignCustomersToMandal(req.params.id, req.body.customerIds, req.user, req);
  return sendSuccess(res, { message: 'Customers assigned to Mandal', data });
});

const removeCustomer = asyncHandler(async (req, res) => {
  const data = await mandalsService.removeCustomerFromMandal(req.params.id, req.params.customerId, req.user, req);
  return sendSuccess(res, { message: 'Customer removed from Mandal', data });
});

const getMandalCustomers = asyncHandler(async (req, res) => {
  const data = await mandalsService.getMandalCustomers(req.params.id);
  return sendSuccess(res, { message: 'Mandal customers fetched', data });
});

const getMandalSummary = asyncHandler(async (req, res) => {
  const data = await mandalsService.getMandalSummaries(
    new mongoose.Types.ObjectId(req.params.id),
    req.validated?.query || req.query
  );
  return sendSuccess(res, { message: 'Mandal summary fetched', data });
});

const getAllSummaries = asyncHandler(async (req, res) => {
  const data = await mandalsService.getMandalSummaries(null, req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Mandal summaries fetched', data });
});

module.exports = {
  createMandal,
  updateMandal,
  getMandals,
  getMandal,
  assignCustomers,
  removeCustomer,
  getMandalCustomers,
  getMandalSummary,
  getAllSummaries,
};
