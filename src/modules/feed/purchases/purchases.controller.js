const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const purchasesService = require('./purchases.service');
const weighmentsService = require('../weighments/weighments.service');
const qualityChecksService = require('../quality-checks/qualityChecks.service');

const createPurchase = asyncHandler(async (req, res) => {
  const data = await purchasesService.createPurchase(req.body, req.user, req);
  return sendCreated(res, 'Purchase created', data);
});

const getPurchases = asyncHandler(async (req, res) => {
  const result = await purchasesService.listPurchases(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Purchases fetched', data: result.items, meta: result.meta });
});

const getPurchase = asyncHandler(async (req, res) => {
  const data = await purchasesService.getPurchaseById(req.params.id);
  return sendSuccess(res, { message: 'Purchase details fetched', data });
});

const updatePurchase = asyncHandler(async (req, res) => {
  const data = await purchasesService.updateDraftPurchase(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Purchase draft updated', data });
});

const submitPurchase = asyncHandler(async (req, res) => {
  const data = await purchasesService.submitPurchaseForInspection(req.params.id, req.user, req);
  return sendSuccess(res, { message: 'Purchase submitted for weighment and inspection', data });
});

const recordPurchaseWeighment = asyncHandler(async (req, res) => {
  const data = await weighmentsService.recordWeighment(
    { ...req.body, purchase: req.params.id },
    req.user,
    req
  );
  return sendCreated(res, 'Purchase weighment recorded', data);
});

const recordPurchaseQualityCheck = asyncHandler(async (req, res) => {
  const data = await qualityChecksService.performQualityCheck(
    { ...req.body, purchase: req.params.id },
    req.user,
    req
  );
  return sendCreated(res, 'Purchase quality check recorded', data);
});

const finalizePurchase = asyncHandler(async (req, res) => {
  const result = await purchasesService.finalizePurchase(req.params.id, req.user, req);
  const msg = result.alreadyFinalized
    ? 'Purchase was already finalized; stock was not double-updated'
    : 'Purchase finalized and raw material stock updated';
  return sendSuccess(res, { message: msg, data: result });
});

module.exports = {
  createPurchase,
  getPurchases,
  getPurchase,
  updatePurchase,
  submitPurchase,
  recordPurchaseWeighment,
  recordPurchaseQualityCheck,
  finalizePurchase,
};
