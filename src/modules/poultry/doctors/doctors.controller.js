const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const doctorsService = require('./doctors.service');

const createDoctor = asyncHandler(async (req, res) => {
  const data = await doctorsService.createDoctor(req.body, req.user, req);
  return sendCreated(res, 'Doctor created', data);
});

const getDoctors = asyncHandler(async (req, res) => {
  const result = await doctorsService.listDoctors(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Doctors fetched', data: result.items, meta: result.meta });
});

const getDoctor = asyncHandler(async (req, res) => {
  const data = await doctorsService.getDoctorById(req.params.id);
  return sendSuccess(res, { message: 'Doctor fetched', data });
});

const updateDoctor = asyncHandler(async (req, res) => {
  const data = await doctorsService.updateDoctor(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Doctor updated', data });
});

const addVisit = asyncHandler(async (req, res) => {
  const data = await doctorsService.addDoctorVisit(req.params.id, req.body, req.user, req);
  return sendCreated(res, 'Doctor visit recorded', data);
});

const getVisits = asyncHandler(async (req, res) => {
  const data = await doctorsService.getDoctorVisits(req.params.id);
  return sendSuccess(res, { message: 'Doctor visit history fetched', data });
});

module.exports = {
  createDoctor,
  getDoctors,
  getDoctor,
  updateDoctor,
  addVisit,
  getVisits,
};
