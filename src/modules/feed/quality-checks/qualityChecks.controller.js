const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const qualityChecksService = require('./qualityChecks.service');

const createQualityCheck = asyncHandler(async (req, res) => {
  const data = await qualityChecksService.performQualityCheck(req.body, req.user, req);
  return sendCreated(res, 'Quality inspection recorded', data);
});

const getQualityChecks = asyncHandler(async (req, res) => {
  const result = await qualityChecksService.listQualityChecks(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Quality checks fetched', data: result.items, meta: result.meta });
});

module.exports = {
  createQualityCheck,
  getQualityChecks,
};
