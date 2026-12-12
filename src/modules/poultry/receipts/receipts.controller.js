const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const receiptsService = require('./receipts.service');

const createReceipt = asyncHandler(async (req, res) => {
  const data = await receiptsService.createReceipt(req.body, req.user, req);
  return sendCreated(res, 'Receipt recorded', data);
});

const getReceipts = asyncHandler(async (req, res) => {
  const result = await receiptsService.listReceipts(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Receipts fetched', data: result.items, meta: result.meta });
});

const getCreditSales = asyncHandler(async (req, res) => {
  const data = await receiptsService.listCreditSales(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Credit sales fetched', data });
});

const getCustomerOutstanding = asyncHandler(async (req, res) => {
  const data = await receiptsService.getCustomerOutstanding(req.params.customerId);
  return sendSuccess(res, { message: 'Customer outstanding fetched', data });
});

module.exports = {
  createReceipt,
  getReceipts,
  getCreditSales,
  getCustomerOutstanding,
};
