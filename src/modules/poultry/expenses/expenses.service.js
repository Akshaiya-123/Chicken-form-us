const Expense = require('./expense.model');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const createExpense = async (payload, actor, req) => {
  const expenseNumber = await nextCode('expense', 'EXP');
  const expense = await Expense.create({
    ...payload,
    expenseNumber,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'EXPENSE_CREATED',
    entityType: 'Expense',
    entityId: expense._id,
    newValues: expense.toObject(),
    req,
  });

  return expense;
};

const listExpenses = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'date'),
  };
  if (query.domain) filter.domain = query.domain;
  if (query.category) filter.category = query.category;
  if (query.chickBatch) filter.chickBatch = query.chickBatch;
  if (query.growerBatch) filter.growerBatch = query.growerBatch;
  if (query.layerBuilding) filter.layerBuilding = query.layerBuilding;
  if (query.search) filter.description = new RegExp(query.search, 'i');

  const [items, total] = await Promise.all([
    Expense.find(filter)
      .populate('createdBy', 'name email')
      .populate('chickBatch', 'batchNumber')
      .populate('growerBatch', 'batchNumber')
      .populate('layerBuilding', 'code name')
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Expense.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getExpenseById = async (id) => {
  const doc = await Expense.findById(id)
    .populate('createdBy', 'name email')
    .populate('chickBatch', 'batchNumber')
    .populate('growerBatch', 'batchNumber')
    .populate('layerBuilding', 'code name')
    .lean();
  if (!doc) throw new AppError(404, 'Expense not found');
  return doc;
};

const updateExpense = async (id, payload, actor, req) => {
  const doc = await Expense.findById(id);
  if (!doc) throw new AppError(404, 'Expense not found');

  const prev = doc.toObject();
  Object.assign(doc, payload);
  doc.updatedBy = actor._id;
  await doc.save();

  await logAudit({
    userId: actor._id,
    action: 'EXPENSE_UPDATED',
    entityType: 'Expense',
    entityId: doc._id,
    previousValues: prev,
    newValues: doc.toObject(),
    req,
  });

  return doc;
};

const getExpenseCategories = async () => {
  const categories = await Expense.distinct('category');
  const defaults = ['Feed', 'Vaccination', 'Medicine', 'Electricity', 'Labor', 'Maintenance', 'Transport', 'Misc'];
  return Array.from(new Set([...defaults, ...categories])).sort();
};

const getExpenseSummaryReport = async (query = {}) => {
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'date'),
  };
  if (query.domain) filter.domain = query.domain;

  const byCategory = await Expense.aggregate([
    { $match: filter },
    {
      $group: {
        _id: '$category',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { totalAmount: -1 } },
  ]);

  const grandTotal = byCategory.reduce((sum, c) => sum + c.totalAmount, 0);
  return { grandTotal, byCategory };
};

module.exports = {
  createExpense,
  listExpenses,
  getExpenseById,
  updateExpense,
  getExpenseCategories,
  getExpenseSummaryReport,
};
