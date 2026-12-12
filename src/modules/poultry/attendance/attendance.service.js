const Employee = require('./employee.model');
const Attendance = require('./attendance.model');
const AppError = require('../../../utils/AppError');
const { startOfUtcDay, formatDateKey, buildDateRangeFilter } = require('../../../utils/dateUtils');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const createEmployee = async (payload, actor, req) => {
  const employeeCode = payload.employeeCode || (await nextCode('employee', 'EMP'));
  const existing = await Employee.findOne({ employeeCode });
  if (existing) throw new AppError(409, `Employee code "${employeeCode}" already exists`);

  const employee = await Employee.create({
    ...payload,
    employeeCode,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'EMPLOYEE_CREATED',
    entityType: 'Employee',
    entityId: employee._id,
    newValues: employee.toObject(),
    req,
  });

  return employee;
};

const listEmployees = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.department) filter.department = query.department;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { employeeCode: regex }, { designation: regex }];
  }

  const [items, total] = await Promise.all([
    Employee.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Employee.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const updateEmployee = async (id, payload, actor, req) => {
  const emp = await Employee.findById(id);
  if (!emp) throw new AppError(404, 'Employee not found');

  const prev = emp.toObject();
  Object.assign(emp, payload);
  emp.updatedBy = actor._id;
  await emp.save();

  await logAudit({
    userId: actor._id,
    action: 'EMPLOYEE_UPDATED',
    entityType: 'Employee',
    entityId: emp._id,
    previousValues: prev,
    newValues: emp.toObject(),
    req,
  });

  return emp;
};

const markAttendance = async (payload, actor, req) => {
  const emp = await Employee.findById(payload.employee);
  if (!emp) throw new AppError(404, 'Employee not found');

  const date = startOfUtcDay(payload.date);
  const dateKey = formatDateKey(date);

  const existing = await Attendance.findOne({ employee: emp._id, dateKey });
  if (existing) {
    const prev = existing.toObject();
    existing.status = payload.status;
    existing.leaveReason = payload.leaveReason;
    existing.notes = payload.notes;
    existing.updatedBy = actor._id;
    await existing.save();

    await logAudit({
      userId: actor._id,
      action: 'ATTENDANCE_UPDATED',
      entityType: 'Attendance',
      entityId: existing._id,
      previousValues: prev,
      newValues: existing.toObject(),
      req,
    });

    return existing;
  }

  const record = await Attendance.create({
    employee: emp._id,
    date,
    dateKey,
    status: payload.status,
    leaveReason: payload.leaveReason,
    notes: payload.notes,
    recordedBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'ATTENDANCE_MARKED',
    entityType: 'Attendance',
    entityId: record._id,
    newValues: record.toObject(),
    req,
  });

  return record;
};

const getAttendanceHistory = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'date'),
  };
  if (query.employee) filter.employee = query.employee;
  if (query.status) filter.status = query.status;

  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .populate('employee', 'employeeCode name designation department')
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Attendance.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

module.exports = {
  createEmployee,
  listEmployees,
  updateEmployee,
  markAttendance,
  getAttendanceHistory,
};
