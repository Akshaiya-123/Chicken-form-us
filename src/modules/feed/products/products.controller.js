const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const productsService = require('./products.service');

const createProduct = asyncHandler(async (req, res) => {
  const data = await productsService.createRawMaterial(req.body, req.user, req);
  return sendCreated(res, 'Raw material created', data);
});

const getProducts = asyncHandler(async (req, res) => {
  const result = await productsService.listRawMaterials(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Raw materials fetched', data: result.items, meta: result.meta });
});

const getProduct = asyncHandler(async (req, res) => {
  const data = await productsService.getRawMaterialById(req.params.id);
  return sendSuccess(res, { message: 'Raw material fetched', data });
});

const updateProduct = asyncHandler(async (req, res) => {
  const data = await productsService.updateRawMaterial(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Raw material updated', data });
});

module.exports = {
  createProduct,
  getProducts,
  getProduct,
  updateProduct,
};
