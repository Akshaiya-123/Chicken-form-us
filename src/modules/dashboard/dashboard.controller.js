const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const dashboardService = require('./dashboard.service');

const getPoultry = asyncHandler(async (req, res) => {
  const data = await dashboardService.getPoultryDashboard(req.query);
  return sendSuccess(res, { message: 'Poultry dashboard fetched', data });
});

const getFeed = asyncHandler(async (req, res) => {
  const data = await dashboardService.getFeedDashboard(req.query);
  return sendSuccess(res, { message: 'Feed dashboard fetched', data });
});

module.exports = {
  getPoultry,
  getFeed,
};
