const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const batchTransfersService = require('./batchTransfers.service');

const splitAndTransfer = asyncHandler(async (req, res) => {
  const data = await batchTransfersService.splitAndTransferGrowerBatch(req.body, req.user, req);
  return sendCreated(res, 'Batch split and transfer completed', data);
});

const getTransfers = asyncHandler(async (req, res) => {
  const result = await batchTransfersService.listBatchTransfers(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Batch transfers fetched', data: result.items, meta: result.meta });
});

const getTransfer = asyncHandler(async (req, res) => {
  const data = await batchTransfersService.getBatchTransferById(req.params.id);
  return sendSuccess(res, { message: 'Batch transfer fetched', data });
});

module.exports = {
  splitAndTransfer,
  getTransfers,
  getTransfer,
};
