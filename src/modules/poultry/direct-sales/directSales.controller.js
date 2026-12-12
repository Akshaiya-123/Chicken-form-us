const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const directSalesService = require('./directSales.service');

const createSale = asyncHandler(async (req, res) => {
  const data = await directSalesService.createDirectSale(req.body, req.user, req);
  return sendCreated(res, 'Direct sale created', data);
});

const getSales = asyncHandler(async (req, res) => {
  const result = await directSalesService.listDirectSales(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Direct sales fetched', data: result.items, meta: result.meta });
});

const getSale = asyncHandler(async (req, res) => {
  const data = await directSalesService.getDirectSaleById(req.params.id);
  return sendSuccess(res, { message: 'Direct sale details fetched', data });
});

const updateSale = asyncHandler(async (req, res) => {
  const data = await directSalesService.updateDraftDirectSale(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Direct sale draft updated', data });
});

const cancelSale = asyncHandler(async (req, res) => {
  const data = await directSalesService.cancelDirectSale(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Direct sale cancelled', data });
});

module.exports = {
  createSale,
  getSales,
  getSale,
  updateSale,
  cancelSale,
};
