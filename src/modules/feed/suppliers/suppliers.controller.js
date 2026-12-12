const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const suppliersService = require('./suppliers.service');

const createSupplier = asyncHandler(async (req, res) => {
  const data = await suppliersService.createSupplier(req.body, req.user, req);
  return sendCreated(res, 'Supplier created', data);
});

const getSuppliers = asyncHandler(async (req, res) => {
  const result = await suppliersService.listSuppliers(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Suppliers fetched', data: result.items, meta: result.meta });
});

const getSupplier = asyncHandler(async (req, res) => {
  const data = await suppliersService.getSupplierById(req.params.id);
  return sendSuccess(res, { message: 'Supplier fetched', data });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const data = await suppliersService.updateSupplier(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Supplier updated', data });
});

const getSupplierFinancials = asyncHandler(async (req, res) => {
  const data = await suppliersService.getSupplierFinancialSummary(req.params.id);
  return sendSuccess(res, { message: 'Supplier purchase and payment history fetched', data });
});

module.exports = {
  createSupplier,
  getSuppliers,
  getSupplier,
  updateSupplier,
  getSupplierFinancials,
};
