const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const mandalSalesService = require('./mandalSales.service');

const createSale = asyncHandler(async (req, res) => {
  const data = await mandalSalesService.createMandalSale(req.body, req.user, req);
  return sendCreated(res, 'Mandal sale created', data);
});

const getSales = asyncHandler(async (req, res) => {
  const result = await mandalSalesService.listMandalSales(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Mandal sales fetched', data: result.items, meta: result.meta });
});

const getSale = asyncHandler(async (req, res) => {
  const data = await mandalSalesService.getMandalSaleById(req.params.id);
  return sendSuccess(res, { message: 'Mandal sale details fetched', data });
});

const updateSale = asyncHandler(async (req, res) => {
  const data = await mandalSalesService.updateDraftMandalSale(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Mandal sale draft updated', data });
});

const cancelSale = asyncHandler(async (req, res) => {
  const data = await mandalSalesService.cancelMandalSale(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Mandal sale cancelled', data });
});

const createReturn = asyncHandler(async (req, res) => {
  const data = await mandalSalesService.createMandalSalesReturn(req.body, req.user, req);
  return sendCreated(res, 'Mandal sales return submitted for verification', data);
});

const getReturns = asyncHandler(async (req, res) => {
  const result = await mandalSalesService.listMandalSalesReturns(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Mandal sales returns fetched', data: result.items, meta: result.meta });
});

module.exports = {
  createSale,
  getSales,
  getSale,
  updateSale,
  cancelSale,
  createReturn,
  getReturns,
};
