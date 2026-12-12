const Vaccination = require('./vaccination.model');
const Expense = require('../expenses/expense.model');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const recordVaccination = async (payload, actor, req) => {
  if (!payload.chickBatch && !payload.growerBatch && !payload.layerBuilding && !payload.layerAllocation) {
    throw new AppError(400, 'At least one batch or layer reference is required for vaccination');
  }

  return runInTransaction(async (session) => {
    const vaccinationNumber = await nextCode('vaccination', 'VAC', session);

    let linkedExpenseId = payload.expense || undefined;
    if (!linkedExpenseId && payload.expenseAmount && payload.expenseAmount > 0) {
      const expenseNumber = await nextCode('expense', 'EXP', session);
      const [exp] = await Expense.create(
        [
          {
            expenseNumber,
            domain: 'POULTRY',
            category: 'Vaccination',
            amount: payload.expenseAmount,
            date: payload.administrationDate,
            description: `Vaccine: ${payload.vaccineName} (${vaccinationNumber})`,
            chickBatch: payload.chickBatch,
            growerBatch: payload.growerBatch,
            layerBuilding: payload.layerBuilding,
            referenceType: 'Vaccination',
            createdBy: actor._id,
          },
        ],
        { session }
      );
      linkedExpenseId = exp._id;
    }

    const [vaccination] = await Vaccination.create(
      [
        {
          vaccinationNumber,
          vaccineName: payload.vaccineName,
          quantity: payload.quantity,
          unit: payload.unit || 'doses',
          administrationDate: payload.administrationDate,
          nextDueDate: payload.nextDueDate,
          chickBatch: payload.chickBatch,
          growerBatch: payload.growerBatch,
          layerBuilding: payload.layerBuilding,
          layerAllocation: payload.layerAllocation,
          doctor: payload.doctor,
          expense: linkedExpenseId,
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    if (linkedExpenseId && payload.expenseAmount) {
      await Expense.findByIdAndUpdate(
        linkedExpenseId,
        { referenceId: vaccination._id },
        { session }
      );
    }

    await logAudit(
      {
        userId: actor._id,
        action: 'VACCINATION_RECORDED',
        entityType: 'Vaccination',
        entityId: vaccination._id,
        newValues: vaccination.toObject(),
        req,
      },
      session
    );

    return vaccination;
  });
};

const listVaccinations = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'administrationDate'),
  };
  if (query.chickBatch) filter.chickBatch = query.chickBatch;
  if (query.growerBatch) filter.growerBatch = query.growerBatch;
  if (query.layerBuilding) filter.layerBuilding = query.layerBuilding;
  if (query.vaccineName) filter.vaccineName = new RegExp(query.vaccineName, 'i');

  const [items, total] = await Promise.all([
    Vaccination.find(filter)
      .populate('chickBatch', 'batchNumber')
      .populate('growerBatch', 'batchNumber')
      .populate('layerBuilding', 'code name')
      .populate('layerAllocation', 'subBatchCode')
      .populate('doctor', 'name')
      .populate('expense', 'expenseNumber amount')
      .sort({ administrationDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Vaccination.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getVaccinationById = async (id) => {
  const doc = await Vaccination.findById(id)
    .populate('chickBatch', 'batchNumber')
    .populate('growerBatch', 'batchNumber')
    .populate('layerBuilding', 'code name')
    .populate('layerAllocation', 'subBatchCode')
    .populate('doctor', 'name contactNumber')
    .populate('expense', 'expenseNumber amount category')
    .lean();
  if (!doc) throw new AppError(404, 'Vaccination record not found');
  return doc;
};

module.exports = {
  recordVaccination,
  listVaccinations,
  getVaccinationById,
};
