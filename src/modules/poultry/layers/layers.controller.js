const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const layersService = require('./layers.service');

const createBuilding = asyncHandler(async (req, res) => {
  const data = await layersService.createLayerBuilding(req.body, req.user, req);
  return sendCreated(res, 'Layer building created', data);
});

const getBuildings = asyncHandler(async (req, res) => {
  const result = await layersService.listLayerBuildings(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Layer buildings fetched', data: result.items, meta: result.meta });
});

const getBuilding = asyncHandler(async (req, res) => {
  const data = await layersService.getLayerBuildingById(req.params.id);
  return sendSuccess(res, { message: 'Layer building fetched', data });
});

const updateBuilding = asyncHandler(async (req, res) => {
  const data = await layersService.updateLayerBuilding(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Layer building updated', data });
});

const getCounts = asyncHandler(async (_req, res) => {
  const data = await layersService.getLayerWiseChickenCount();
  return sendSuccess(res, { message: 'Layer-wise chicken count fetched', data });
});

const allocate = asyncHandler(async (req, res) => {
  const data = await layersService.allocateBatchToLayer(req.body, req.user, req);
  return sendCreated(res, 'Batch allocated to layer building', data);
});

const transfer = asyncHandler(async (req, res) => {
  const data = await layersService.transferBetweenLayers(req.body, req.user, req);
  return sendCreated(res, 'Layer transfer completed', data);
});

const getAllocations = asyncHandler(async (req, res) => {
  const result = await layersService.listLayerAllocations(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Layer allocations fetched', data: result.items, meta: result.meta });
});

const getAllocation = asyncHandler(async (req, res) => {
  const data = await layersService.getLayerAllocationById(req.params.id);
  return sendSuccess(res, { message: 'Layer allocation fetched', data });
});

const recordMortality = asyncHandler(async (req, res) => {
  const data = await layersService.recordLayerMortality(req.params.id, req.body, req.user, req);
  return sendCreated(res, 'Layer mortality submitted for verification', data);
});

const getLifecycle = asyncHandler(async (req, res) => {
  const data = await layersService.getLayerLifecycle(req.params.id);
  return sendSuccess(res, { message: 'Layer lifecycle fetched', data });
});

module.exports = {
  createBuilding,
  getBuildings,
  getBuilding,
  updateBuilding,
  getCounts,
  allocate,
  transfer,
  getAllocations,
  getAllocation,
  recordMortality,
  getLifecycle,
};
