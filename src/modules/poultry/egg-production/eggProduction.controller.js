const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const eggProdService = require('./eggProduction.service');

const createProduction = asyncHandler(async (req, res) => {
  const data = await eggProdService.createEggProductionEntry(req.body, req.user, req);
  return sendCreated(res, 'Egg production recorded', data);
});

const createConsolidated = asyncHandler(async (req, res) => {
  const data = await eggProdService.createConsolidatedDailyLayerEntry(req.body, req.user, req);
  return sendCreated(res, 'Consolidated daily layer entries recorded', data);
});

const getProductions = asyncHandler(async (req, res) => {
  const result = await eggProdService.listEggProductions(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Egg production records fetched', data: result.items, meta: result.meta });
});

const getProduction = asyncHandler(async (req, res) => {
  const data = await eggProdService.getEggProductionById(req.params.id);
  return sendSuccess(res, { message: 'Egg production record fetched', data });
});

const updateProduction = asyncHandler(async (req, res) => {
  const data = await eggProdService.updateDraftEggProduction(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Egg production draft updated', data });
});

module.exports = {
  createProduction,
  createConsolidated,
  getProductions,
  getProduction,
  updateProduction,
};
