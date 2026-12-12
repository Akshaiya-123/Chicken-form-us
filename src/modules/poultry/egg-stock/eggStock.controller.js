const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/apiResponse');
const eggStockService = require('./eggStock.service');

const getCurrentStock = asyncHandler(async (req, res) => {
  const date = req.query.date ? new Date(req.query.date) : new Date();
  const data = await eggStockService.getCurrentEggStock(date);
  return sendSuccess(res, { message: 'Current egg stock fetched', data });
});

const getStockHistory = asyncHandler(async (req, res) => {
  const result = await eggStockService.listEggStockHistory(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Egg stock history fetched', data: result.items, meta: result.meta });
});

const getLedger = asyncHandler(async (req, res) => {
  const result = await eggStockService.listStockLedger(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Stock ledger fetched', data: result.items, meta: result.meta });
});

const recordReverseProductivity = asyncHandler(async (req, res) => {
  const result = await eggStockService.recordPhysicalClosingAndReverseProductivity(req.body, req.user, req);
  return sendSuccess(res, {
    message: 'Physical closing stock recorded and reverse productivity calculated',
    data: result,
  });
});

const adjustStock = asyncHandler(async (req, res) => {
  const result = await eggStockService.adjustEggStock(req.body, req.user, req);
  return sendSuccess(res, { message: 'Egg stock adjusted', data: result });
});

module.exports = {
  getCurrentStock,
  getStockHistory,
  getLedger,
  recordReverseProductivity,
  adjustStock,
};
