const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const attendanceService = require('./attendance.service');

const createEmployee = asyncHandler(async (req, res) => {
  const data = await attendanceService.createEmployee(req.body, req.user, req);
  return sendCreated(res, 'Employee created', data);
});

const getEmployees = asyncHandler(async (req, res) => {
  const result = await attendanceService.listEmployees(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Employees fetched', data: result.items, meta: result.meta });
});

const updateEmployee = asyncHandler(async (req, res) => {
  const data = await attendanceService.updateEmployee(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Employee updated', data });
});

const markAttendance = asyncHandler(async (req, res) => {
  const data = await attendanceService.markAttendance(req.body, req.user, req);
  return sendCreated(res, 'Attendance recorded', data);
});

const getHistory = asyncHandler(async (req, res) => {
  const result = await attendanceService.getAttendanceHistory(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Attendance history fetched', data: result.items, meta: result.meta });
});

module.exports = {
  createEmployee,
  getEmployees,
  updateEmployee,
  markAttendance,
  getHistory,
};
