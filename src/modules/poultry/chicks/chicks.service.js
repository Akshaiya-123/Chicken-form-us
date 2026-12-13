const ChickBatch = require('./chickBatch.model');
const { createVerificationEntry } = require('../stock-verification/stockVerification.service');
const { BATCH_STATUS, VERIFICATION_ENTITY_TYPES, VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const calculateChickBalance = (batch) => {
  const initialQuantity = Number(batch.initialQuantity) || 0;
  const approvedMortality = Array.isArray(batch.mortalityEntries)
    ? batch.mortalityEntries
        .filter((m) => m.status === VERIFICATION_STATUS.APPROVED)
        .reduce((sum, m) => sum + (Number(m.count) || 0), 0)
    : Number(batch.approvedMortality) || 0;
  const pendingMortality = Array.isArray(batch.mortalityEntries)
    ? batch.mortalityEntries
        .filter((m) => m.status === VERIFICATION_STATUS.PENDING)
        .reduce((sum, m) => sum + (Number(m.count) || 0), 0)
    : 0;
  const transferredQuantity = Number(batch.transferredQuantity) || 0;
  const remainingQuantity = Math.max(0, initialQuantity - approvedMortality - transferredQuantity);

  return {
    initialQuantity,
    approvedMortality,
    pendingMortality,
    transferredQuantity,
    remainingQuantity,
  };
};

const formatChickBatch = (batch) => {
  const obj = typeof batch.toObject === 'function' ? batch.toObject() : batch;
  return {
    ...obj,
    id: obj._id,
    batchCode: obj.batchNumber,
    supplierName: obj.supplier,
    quantityReceived: obj.initialQuantity,
    totalMortality: obj.approvedMortality || 0,
    remainingCount: obj.currentQuantity,
  };
};

const createChickBatch = async (payload, actor, req) => {
  const existing = await ChickBatch.findOne({ batchNumber: payload.batchNumber });
  if (existing) throw new AppError(409, `Chick batch "${payload.batchNumber}" already exists`);

  const batch = await ChickBatch.create({
    ...payload,
    currentQuantity: payload.initialQuantity,
    approvedMortality: 0,
    transferredQuantity: 0,
    status: BATCH_STATUS.ACTIVE,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'CHICK_BATCH_CREATED',
    entityType: 'ChickBatch',
    entityId: batch._id,
    newValues: batch.toObject(),
    req,
  });

  return formatChickBatch(batch);
};

const listChickBatches = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'purchaseDate'),
  };
  if (query.status) {
    const matched = Object.values(BATCH_STATUS).find(
      (s) => s.toLowerCase() === String(query.status).trim().toLowerCase()
    );
    filter.status = matched || query.status;
  }
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ batchNumber: regex }, { supplier: regex }, { breed: regex }];
  }

  const [rawItems, total] = await Promise.all([
    ChickBatch.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ChickBatch.countDocuments(filter),
  ]);

  const items = rawItems.map(formatChickBatch);
  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getChickBatchById = async (id) => {
  const batch = await ChickBatch.findById(id)
    .populate('createdBy', 'name email')
    .populate('mortalityEntries.submittedBy', 'name email')
    .populate('mortalityEntries.verifiedBy', 'name email')
    .lean();
  if (!batch) throw new AppError(404, 'Chick batch not found');
  return {
    ...formatChickBatch(batch),
    balanceSummary: calculateChickBalance(batch),
  };
};

const updateChickBatch = async (id, payload, actor, req) => {
  const batch = await ChickBatch.findById(id);
  if (!batch) throw new AppError(404, 'Chick batch not found');

  const prev = batch.toObject();

  if (payload.initialQuantity !== undefined && payload.initialQuantity !== batch.initialQuantity) {
    const minAllowed = batch.approvedMortality + batch.transferredQuantity;
    if (payload.initialQuantity < minAllowed) {
      throw new AppError(
        400,
        `Initial quantity cannot be less than approved mortality + transferred quantity (${minAllowed})`
      );
    }
    batch.initialQuantity = payload.initialQuantity;
    batch.currentQuantity = payload.initialQuantity - batch.approvedMortality - batch.transferredQuantity;
  }

  if (payload.supplier !== undefined) batch.supplier = payload.supplier;
  if (payload.breed !== undefined) batch.breed = payload.breed;
  if (payload.purchaseDate !== undefined) batch.purchaseDate = payload.purchaseDate;
  if (payload.status !== undefined) batch.status = payload.status;
  if (payload.notes !== undefined) batch.notes = payload.notes;
  batch.updatedBy = actor._id;

  await batch.save();

  await logAudit({
    userId: actor._id,
    action: 'CHICK_BATCH_UPDATED',
    entityType: 'ChickBatch',
    entityId: batch._id,
    previousValues: prev,
    newValues: batch.toObject(),
    req,
  });

  return batch;
};

const recordChickMortality = async (id, payload, actor, req) => {
  return runInTransaction(async (session) => {
    const batch = await ChickBatch.findById(id).session(session);
    if (!batch) throw new AppError(404, 'Chick batch not found');

    if (payload.count > batch.currentQuantity) {
      throw new AppError(
        400,
        `Mortality count (${payload.count}) exceeds current available chicks (${batch.currentQuantity})`
      );
    }

    batch.mortalityEntries.push({
      date: payload.date,
      count: payload.count,
      reason: payload.reason,
      notes: payload.notes,
      status: VERIFICATION_STATUS.PENDING,
      submittedBy: actor._id,
    });
    const addedEntry = batch.mortalityEntries[batch.mortalityEntries.length - 1];

    const verification = await createVerificationEntry(
      {
        entityType: VERIFICATION_ENTITY_TYPES.CHICK_MORTALITY,
        entityId: batch._id,
        subEntityId: addedEntry._id,
        entryDate: payload.date,
        summary: {
          batchNumber: batch.batchNumber,
          mortalityCount: payload.count,
          reason: payload.reason,
        },
        submittedBy: actor._id,
      },
      session
    );

    addedEntry.verificationId = verification._id;
    batch.updatedBy = actor._id;
    await batch.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'CHICK_MORTALITY_SUBMITTED',
        entityType: 'ChickBatch',
        entityId: batch._id,
        newValues: {
          mortalityEntryId: addedEntry._id,
          verificationId: verification._id,
          count: payload.count,
          status: VERIFICATION_STATUS.PENDING,
        },
        req,
      },
      session
    );

    return {
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      currentQuantity: batch.currentQuantity,
      mortalityEntry: addedEntry,
      verification,
    };
  });
};

const getChickMortalityHistory = async (id) => {
  const batch = await ChickBatch.findById(id)
    .populate('mortalityEntries.submittedBy', 'name email')
    .populate('mortalityEntries.verifiedBy', 'name email')
    .lean();
  if (!batch) throw new AppError(404, 'Chick batch not found');
  return {
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    balanceSummary: calculateChickBalance(batch),
    mortalityEntries: batch.mortalityEntries,
  };
};

const getChickBalance = async (id) => {
  const batch = await ChickBatch.findById(id).lean();
  if (!batch) throw new AppError(404, 'Chick batch not found');
  return {
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    status: batch.status,
    ...calculateChickBalance(batch),
  };
};

module.exports = {
  calculateChickBalance,
  createChickBatch,
  listChickBatches,
  getChickBatchById,
  updateChickBatch,
  recordChickMortality,
  getChickMortalityHistory,
  getChickBalance,
};
