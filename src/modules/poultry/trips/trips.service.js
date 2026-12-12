const Trip = require('./trip.model');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const calculateTripTotal = ({
  petrolExpenses = 0,
  allowances = 0,
  salaryEntries = 0,
  otherExpenses = 0,
}) => Number(petrolExpenses) + Number(allowances) + Number(salaryEntries) + Number(otherExpenses);

const createTrip = async (payload, actor, req) => {
  const tripNumber = await nextCode('trip', 'TRP');
  const totalExpenses = calculateTripTotal(payload);

  const trip = await Trip.create({
    ...payload,
    tripNumber,
    totalExpenses,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'TRIP_CREATED',
    entityType: 'Trip',
    entityId: trip._id,
    newValues: trip.toObject(),
    req,
  });

  return trip;
};

const listTrips = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'tripDate'),
  };
  if (query.mandal) filter.mandal = query.mandal;
  if (query.vehicleNumber) filter.vehicleNumber = query.vehicleNumber.toUpperCase();

  const [items, total] = await Promise.all([
    Trip.find(filter)
      .populate('mandal', 'code name')
      .sort({ tripDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Trip.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getTripById = async (id) => {
  const trip = await Trip.findById(id).populate('mandal', 'code name').lean();
  if (!trip) throw new AppError(404, 'Trip record not found');
  return trip;
};

const updateTrip = async (id, payload, actor, req) => {
  const trip = await Trip.findById(id);
  if (!trip) throw new AppError(404, 'Trip record not found');

  const prev = trip.toObject();
  Object.assign(trip, payload);
  trip.totalExpenses = calculateTripTotal(trip);
  trip.updatedBy = actor._id;
  await trip.save();

  await logAudit({
    userId: actor._id,
    action: 'TRIP_UPDATED',
    entityType: 'Trip',
    entityId: trip._id,
    previousValues: prev,
    newValues: trip.toObject(),
    req,
  });

  return trip;
};

const getTripReport = async (query = {}) => {
  const filter = buildDateRangeFilter(query.startDate, query.endDate, 'tripDate');
  const [summary] = await Trip.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalTrips: { $sum: 1 },
        totalPetrol: { $sum: '$petrolExpenses' },
        totalAllowances: { $sum: '$allowances' },
        totalSalaryEntries: { $sum: '$salaryEntries' },
        totalOtherExpenses: { $sum: '$otherExpenses' },
        grandTotalExpenses: { $sum: '$totalExpenses' },
      },
    },
  ]);

  return summary || {
    totalTrips: 0,
    totalPetrol: 0,
    totalAllowances: 0,
    totalSalaryEntries: 0,
    totalOtherExpenses: 0,
    grandTotalExpenses: 0,
  };
};

module.exports = {
  calculateTripTotal,
  createTrip,
  listTrips,
  getTripById,
  updateTrip,
  getTripReport,
};
