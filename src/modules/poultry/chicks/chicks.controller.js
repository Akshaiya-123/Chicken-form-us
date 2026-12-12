const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const chicksService = require('./chicks.service');

const createChickBatch = asyncHandler(async (req, res) => {
  const data = await chicksService.createChickBatch(req.body, req.user, req);
  return sendCreated(res, 'Chick batch created', data);
});

const getChickBatches = asyncHandler(async (req, res) => {
  const result = await chicksService.listChickBatches(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Chick batches fetched', data: result.items, meta: result.meta });
});

const getChickBatch = asyncHandler(async (req, res) => {
  const data = await chicksService.getChickBatchById(req.params.id);
  return sendSuccess(res, { message: 'Chick batch fetched', data });
});

const updateChickBatch = asyncHandler(async (req, res) => {
  const data = await chicksService.updateChickBatch(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Chick batch updated', data });
});

const recordMortality = asyncHandler(async (req, res) => {
  const data = await chicksService.recordChickMortality(req.params.id, req.body, req.user, req);
  return sendCreated(res, 'Chick mortality submitted for verification', data);
});

const getMortalityHistory = asyncHandler(async (req, res) => {
  const data = await chicksService.getChickMortalityHistory(req.params.id);
  return sendSuccess(res, { message: 'Chick mortality history fetched', data });
});

const getBalance = asyncHandler(async (req, res) => {
  const data = await chicksService.getChickBalance(req.params.id);
  return sendSuccess(res, { message: 'Chick balance calculated', data });
});

module.exports = {
  createChickBatch,
  getChickBatches,
  getChickBatch,
  updateChickBatch,
  recordMortality,
  getMortalityHistory,
  getBalance,
};
