const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const medicinesService = require('./medicines.service');

const createMedicine = asyncHandler(async (req, res) => {
  const data = await medicinesService.createMedicine(req.body, req.user, req);
  return sendCreated(res, 'Medicine created', data);
});

const getMedicines = asyncHandler(async (req, res) => {
  const result = await medicinesService.listMedicines(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Medicines fetched', data: result.items, meta: result.meta });
});

const getMedicine = asyncHandler(async (req, res) => {
  const data = await medicinesService.getMedicineById(req.params.id);
  return sendSuccess(res, { message: 'Medicine fetched', data });
});

const updateMedicine = asyncHandler(async (req, res) => {
  const data = await medicinesService.updateMedicine(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Medicine updated', data });
});

module.exports = {
  createMedicine,
  getMedicines,
  getMedicine,
  updateMedicine,
};
