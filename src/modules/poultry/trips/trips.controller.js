const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const tripsService = require('./trips.service');

const createTrip = asyncHandler(async (req, res) => {
  const data = await tripsService.createTrip(req.body, req.user, req);
  return sendCreated(res, 'Trip recorded', data);
});

const getTrips = asyncHandler(async (req, res) => {
  const result = await tripsService.listTrips(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Trips fetched', data: result.items, meta: result.meta });
});

const getTrip = asyncHandler(async (req, res) => {
  const data = await tripsService.getTripById(req.params.id);
  return sendSuccess(res, { message: 'Trip fetched', data });
});

const updateTrip = asyncHandler(async (req, res) => {
  const data = await tripsService.updateTrip(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Trip updated', data });
});

const getTripSummary = asyncHandler(async (req, res) => {
  const data = await tripsService.getTripReport(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Trip expense summary fetched', data });
});

module.exports = {
  createTrip,
  getTrips,
  getTrip,
  updateTrip,
  getTripSummary,
};
