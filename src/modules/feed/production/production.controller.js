const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const productionService = require('./production.service');

const preview = asyncHandler(async (req, res) => {
  const data = await productionService.previewProduction(req.body);
  return sendSuccess(res, { message: 'Feed production requirements calculated', data });
});

const produce = asyncHandler(async (req, res) => {
  const result = await productionService.executeProduction(req.body, req.user, req);
  if (result.duplicate) {
    return sendSuccess(res, {
      message: 'Duplicate production request ignored; returning existing production record',
      data: result,
    });
  }
  return sendCreated(res, 'Feed production completed atomically', result);
});

const getProductions = asyncHandler(async (req, res) => {
  const result = await productionService.listProductions(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Feed production history fetched', data: result.items, meta: result.meta });
});

const getProduction = asyncHandler(async (req, res) => {
  const data = await productionService.getProductionById(req.params.id);
  return sendSuccess(res, { message: 'Feed production record fetched', data });
});

module.exports = {
  preview,
  produce,
  getProductions,
  getProduction,
};
