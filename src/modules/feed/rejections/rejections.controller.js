const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/apiResponse');
const rejectionsService = require('./rejections.service');

const getRejections = asyncHandler(async (req, res) => {
  const result = await rejectionsService.listRejections(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Purchase rejections fetched', data: result.items, meta: result.meta });
});

const getRejection = asyncHandler(async (req, res) => {
  const data = await rejectionsService.getRejectionById(req.params.id);
  return sendSuccess(res, { message: 'Purchase rejection details fetched', data });
});

const decideRejection = asyncHandler(async (req, res) => {
  const data = await rejectionsService.decideRejection(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Purchase rejection decision finalized', data });
});

module.exports = {
  getRejections,
  getRejection,
  decideRejection,
};
