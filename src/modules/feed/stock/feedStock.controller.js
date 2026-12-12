const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/apiResponse');
const feedStockService = require('./feedStock.service');

const getStock = asyncHandler(async (_req, res) => {
  const data = await feedStockService.getFeedStockOverview();
  return sendSuccess(res, { message: 'Feed stock status fetched', data });
});

const getLedger = asyncHandler(async (req, res) => {
  const result = await feedStockService.getFeedStockLedger(req.query);
  return sendSuccess(res, { message: 'Feed stock ledger fetched', data: result.items, meta: result.meta });
});

module.exports = {
  getStock,
  getLedger,
};
