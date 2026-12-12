const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess } = require('../../../utils/apiResponse');
const verificationService = require('./stockVerification.service');

const submitEntry = asyncHandler(async (req, res) => {
  const data = await verificationService.submitDraftForVerification(req.body, req.user, req);
  return sendSuccess(res, { message: 'Entry submitted for verification', data });
});

const getPending = asyncHandler(async (req, res) => {
  const result = await verificationService.listPendingVerifications(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Pending verifications fetched', data: result.items, meta: result.meta });
});

const getHistory = asyncHandler(async (req, res) => {
  const result = await verificationService.listVerificationHistory(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Verification history fetched', data: result.items, meta: result.meta });
});

const getDetails = asyncHandler(async (req, res) => {
  const data = await verificationService.getVerificationById(req.params.id);
  return sendSuccess(res, { message: 'Verification details fetched', data });
});

const approveEntry = asyncHandler(async (req, res) => {
  const result = await verificationService.approveVerification(req.params.id, req.body, req.user, req);
  const message = result.alreadyApproved
    ? 'Entry was already approved; stock was not double-updated'
    : 'Entry approved and finalized';
  return sendSuccess(res, { message, data: result });
});

const rejectEntry = asyncHandler(async (req, res) => {
  const data = await verificationService.rejectVerification(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Entry rejected', data });
});

const resubmitEntry = asyncHandler(async (req, res) => {
  const data = await verificationService.resubmitVerification(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Entry resubmitted for verification', data });
});

module.exports = {
  submitEntry,
  getPending,
  getHistory,
  getDetails,
  approveEntry,
  rejectEntry,
  resubmitEntry,
};
