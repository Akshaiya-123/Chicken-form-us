const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const vaccinesService = require('./vaccines.service');

const recordVaccination = asyncHandler(async (req, res) => {
  const data = await vaccinesService.recordVaccination(req.body, req.user, req);
  return sendCreated(res, 'Vaccination recorded', data);
});

const getVaccinations = asyncHandler(async (req, res) => {
  const result = await vaccinesService.listVaccinations(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Vaccinations fetched', data: result.items, meta: result.meta });
});

const getVaccination = asyncHandler(async (req, res) => {
  const data = await vaccinesService.getVaccinationById(req.params.id);
  return sendSuccess(res, { message: 'Vaccination fetched', data });
});

module.exports = {
  recordVaccination,
  getVaccinations,
  getVaccination,
};
