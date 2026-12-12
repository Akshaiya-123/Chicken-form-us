const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const receiptsService = require('./receipts.service');

const createPayment = asyncHandler(async (req, res) => {
  const data = await receiptsService.createSupplierPayment(req.body, req.user, req);
  return sendCreated(res, 'Supplier payment recorded', data);
});

const getPayments = asyncHandler(async (req, res) => {
  const result = await receiptsService.listSupplierPayments(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Supplier payments fetched', data: result.items, meta: result.meta });
});

module.exports = {
  createPayment,
  getPayments,
};
