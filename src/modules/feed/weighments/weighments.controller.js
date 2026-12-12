const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const weighmentsService = require('./weighments.service');

const createWeighment = asyncHandler(async (req, res) => {
  const data = await weighmentsService.recordWeighment(req.body, req.user, req);
  return sendCreated(res, 'Weighment recorded', data);
});

const getWeighments = asyncHandler(async (req, res) => {
  const result = await weighmentsService.listWeighments(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Weighments fetched', data: result.items, meta: result.meta });
});

const getWeighment = asyncHandler(async (req, res) => {
  const data = await weighmentsService.getWeighmentById(req.params.id);
  return sendSuccess(res, { message: 'Weighment fetched', data });
});

module.exports = {
  createWeighment,
  getWeighments,
  getWeighment,
};
