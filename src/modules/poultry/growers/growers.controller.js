const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const growersService = require('./growers.service');

const transferFromChick = asyncHandler(async (req, res) => {
  const data = await growersService.transferChicksToGrower(req.body, req.user, req);
  return sendCreated(res, 'Chicks transferred to grower batch', data);
});

const getGrowers = asyncHandler(async (req, res) => {
  const result = await growersService.listGrowerBatches(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Grower batches fetched', data: result.items, meta: result.meta });
});

const getGrower = asyncHandler(async (req, res) => {
  const data = await growersService.getGrowerBatchById(req.params.id);
  return sendSuccess(res, { message: 'Grower batch fetched', data });
});

const categorizeGrower = asyncHandler(async (req, res) => {
  const data = await growersService.categorizeGrowerBatch(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Grower hen/cock categorization updated', data });
});

const recordMortality = asyncHandler(async (req, res) => {
  const data = await growersService.recordGrowerMortality(req.params.id, req.body, req.user, req);
  return sendCreated(res, 'Grower mortality submitted for verification', data);
});

const getSurvival = asyncHandler(async (req, res) => {
  const data = await growersService.getGrowerSurvival(req.params.id);
  return sendSuccess(res, { message: 'Grower survival summary fetched', data });
});

const getHistory = asyncHandler(async (req, res) => {
  const data = await growersService.getGrowerHistory(req.params.id);
  return sendSuccess(res, { message: 'Grower history fetched', data });
});

module.exports = {
  transferFromChick,
  getGrowers,
  getGrower,
  categorizeGrower,
  recordMortality,
  getSurvival,
  getHistory,
};
