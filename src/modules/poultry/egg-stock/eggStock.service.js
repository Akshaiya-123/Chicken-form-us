const EggStock = require('./eggStock.model');
const StockLedger = require('./stockLedger.model');
const { env } = require('../../../config/env');
const { STOCK_MOVEMENT_TYPES } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { startOfUtcDay, formatDateKey, buildDateRangeFilter } = require('../../../utils/dateUtils');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');
const {
  calculateTrayBreakdown,
  calculateClosingStock,
  calculateReverseEggProductivity,
} = require('./eggStock.calculator');

const getOrCreateDailyEggStock = async (dateInput, userId, session = null) => {
  const stockDate = startOfUtcDay(dateInput);
  const dateKey = formatDateKey(stockDate);

  let query = EggStock.findOne({ dateKey });
  if (session) query = query.session(session);
  let doc = await query;

  if (doc) return doc;

  let prevQuery = EggStock.findOne({ stockDate: { $lt: stockDate } }).sort({ stockDate: -1 });
  if (session) prevQuery = prevQuery.session(session);
  const previousDay = await prevQuery;

  const openingStock = previousDay ? previousDay.closingStock : 0;
  const categoryQuantities = previousDay
    ? {
        singleYolk: previousDay.categoryQuantities?.singleYolk || 0,
        doubleYolk: previousDay.categoryQuantities?.doubleYolk || 0,
        cracked: previousDay.categoryQuantities?.cracked || 0,
      }
    : { singleYolk: 0, doubleYolk: 0, cracked: 0 };

  const trayInfo = calculateTrayBreakdown(openingStock, env.eggsPerTray);

  const payload = {
    stockDate,
    dateKey,
    openingStock,
    eggProduction: 0,
    salesDeduction: 0,
    returnedEggs: 0,
    adjustments: 0,
    closingStock: openingStock,
    categoryQuantities,
    eggsPerTray: trayInfo.eggsPerTray,
    trayCount: trayInfo.trayCount,
    looseEggs: trayInfo.looseEggs,
    lastUpdatedBy: userId,
  };

  if (session) {
    const [created] = await EggStock.create([payload], { session });
    return created;
  }

  return EggStock.create(payload);
};

const syncSubsequentDays = async (afterDate, session) => {
  const startDate = startOfUtcDay(afterDate);
  const current = await EggStock.findOne({ stockDate: startDate }).session(session);
  if (!current) return;

  const laterDocs = await EggStock.find({ stockDate: { $gt: startDate } })
    .sort({ stockDate: 1 })
    .session(session);

  let prevClosing = current.closingStock;
  for (const dayDoc of laterDocs) {
    dayDoc.openingStock = prevClosing;
    dayDoc.closingStock = calculateClosingStock({
      openingStock: dayDoc.openingStock,
      eggProduction: dayDoc.eggProduction,
      salesDeduction: dayDoc.salesDeduction,
      returnedEggs: dayDoc.returnedEggs,
      adjustments: dayDoc.adjustments,
    });
    const trayInfo = calculateTrayBreakdown(dayDoc.closingStock, dayDoc.eggsPerTray || env.eggsPerTray);
    dayDoc.trayCount = trayInfo.trayCount;
    dayDoc.looseEggs = trayInfo.looseEggs;
    await dayDoc.save({ session });
    prevClosing = dayDoc.closingStock;
  }
};

const postEggStockMovement = async (
  {
    date,
    movementType,
    eggCategory = 'singleYolk',
    quantityAdded = 0,
    quantityDeducted = 0,
    referenceType,
    referenceId,
    idempotencyKey,
    userId,
    approvalReference = null,
    remarks,
  },
  session
) => {
  if (!session) {
    throw new AppError(500, 'postEggStockMovement requires an active MongoDB transaction session');
  }

  const existingLedger = await StockLedger.findOne({ idempotencyKey }).session(session);
  if (existingLedger) {
    const stock = await getOrCreateDailyEggStock(date, userId, session);
    return { duplicate: true, ledgerEntry: existingLedger, stock };
  }

  const stock = await getOrCreateDailyEggStock(date, userId, session);
  const previousBalance = stock.closingStock;

  const added = Number(quantityAdded) || 0;
  const deducted = Number(quantityDeducted) || 0;

  if (added < 0 || deducted < 0) {
    throw new AppError(400, 'Movement quantities cannot be negative');
  }

  if (movementType === STOCK_MOVEMENT_TYPES.PRODUCTION) {
    stock.eggProduction += added;
  } else if (
    movementType === STOCK_MOVEMENT_TYPES.SALE_MANDAL ||
    movementType === STOCK_MOVEMENT_TYPES.SALE_DIRECT
  ) {
    stock.salesDeduction += deducted;
  } else if (movementType === STOCK_MOVEMENT_TYPES.SALE_CANCELLATION) {
    stock.salesDeduction = Math.max(0, stock.salesDeduction - added);
    if (added > stock.salesDeduction && stock.salesDeduction === 0) {
      stock.adjustments += added;
    }
  } else if (movementType === STOCK_MOVEMENT_TYPES.RETURN_APPROVED) {
    stock.returnedEggs += added;
  } else if (movementType === STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD) {
    stock.adjustments += added;
  } else if (movementType === STOCK_MOVEMENT_TYPES.ADJUSTMENT_DEDUCT) {
    stock.adjustments -= deducted;
  }

  if (eggCategory && ['singleYolk', 'doubleYolk', 'cracked'].includes(eggCategory)) {
    const currentCatQty = stock.categoryQuantities?.[eggCategory] || 0;
    const nextCatQty = currentCatQty + added - deducted;
    if (nextCatQty < 0) {
      throw new AppError(
        400,
        `Insufficient ${eggCategory} egg stock. Available: ${currentCatQty}, requested deduction: ${deducted}`,
        { eggCategory, available: currentCatQty, requested: deducted },
        'INSUFFICIENT_CATEGORY_STOCK'
      );
    }
    stock.categoryQuantities[eggCategory] = nextCatQty;
  }

  const newClosing = calculateClosingStock({
    openingStock: stock.openingStock,
    eggProduction: stock.eggProduction,
    salesDeduction: stock.salesDeduction,
    returnedEggs: stock.returnedEggs,
    adjustments: stock.adjustments,
  });

  stock.closingStock = newClosing;
  const trayInfo = calculateTrayBreakdown(newClosing, stock.eggsPerTray || env.eggsPerTray);
  stock.trayCount = trayInfo.trayCount;
  stock.looseEggs = trayInfo.looseEggs;
  stock.lastUpdatedBy = userId;
  await stock.save({ session });

  const [ledgerEntry] = await StockLedger.create(
    [
      {
        domain: 'EGG',
        eggCategory: eggCategory || null,
        itemName: eggCategory ? `Eggs (${eggCategory})` : 'Eggs',
        referenceType,
        referenceId,
        idempotencyKey,
        movementType,
        quantityAdded: added,
        quantityDeducted: deducted,
        previousBalance,
        newBalance: newClosing,
        date: startOfUtcDay(date),
        user: userId,
        approvalReference,
        remarks,
      },
    ],
    { session }
  );

  await syncSubsequentDays(date, session);

  return { duplicate: false, ledgerEntry, stock };
};

const getCurrentEggStock = async (dateInput = new Date()) => {
  const stockDate = startOfUtcDay(dateInput);
  const dateKey = formatDateKey(stockDate);
  let doc = await EggStock.findOne({ dateKey }).lean();
  if (!doc) {
    const latest = await EggStock.findOne({ stockDate: { $lte: stockDate } })
      .sort({ stockDate: -1 })
      .lean();
    const opening = latest ? latest.closingStock : 0;
    const trayInfo = calculateTrayBreakdown(opening, env.eggsPerTray);
    doc = {
      stockDate,
      dateKey,
      openingStock: opening,
      eggProduction: 0,
      salesDeduction: 0,
      returnedEggs: 0,
      adjustments: 0,
      closingStock: opening,
      categoryQuantities: latest?.categoryQuantities || { singleYolk: 0, doubleYolk: 0, cracked: 0 },
      eggsPerTray: trayInfo.eggsPerTray,
      trayCount: trayInfo.trayCount,
      looseEggs: trayInfo.looseEggs,
    };
  }
  return doc;
};

const listEggStockHistory = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = buildDateRangeFilter(query.startDate, query.endDate, 'stockDate');

  const [items, total] = await Promise.all([
    EggStock.find(filter).sort({ stockDate: -1 }).skip(skip).limit(limit).lean(),
    EggStock.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const listStockLedger = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'date'),
  };
  if (query.domain) filter.domain = query.domain;
  if (query.movementType) filter.movementType = query.movementType;
  if (query.referenceType) filter.referenceType = query.referenceType;

  const [items, total] = await Promise.all([
    StockLedger.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StockLedger.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const recordPhysicalClosingAndReverseProductivity = async (
  { date, physicalClosingStock, notes },
  actor,
  req
) => {
  return runInTransaction(async (session) => {
    const stock = await getOrCreateDailyEggStock(date, actor._id, session);
    const reverseResult = calculateReverseEggProductivity({
      openingStock: stock.openingStock,
      todaysSales: stock.salesDeduction,
      closingPhysicalStock: physicalClosingStock,
      approvedReturns: stock.returnedEggs,
      adjustments: stock.adjustments,
    });

    const prev = {
      physicalClosingStock: stock.physicalClosingStock,
      reverseCalculatedProduction: stock.reverseCalculatedProduction,
    };

    stock.physicalClosingStock = physicalClosingStock;
    stock.reverseCalculatedProduction = reverseResult.calculatedProduction;
    stock.lastUpdatedBy = actor._id;
    await stock.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'EGG_REVERSE_PRODUCTIVITY_RECORDED',
        entityType: 'EggStock',
        entityId: stock._id,
        previousValues: prev,
        newValues: {
          physicalClosingStock,
          reverseCalculatedProduction: reverseResult.calculatedProduction,
          notes,
        },
        remarks: notes,
        req,
      },
      session
    );

    return {
      stock,
      reverseProductivity: reverseResult,
    };
  });
};

const adjustEggStock = async ({ date, eggCategory, quantity, direction, reason }, actor, req) => {
  return runInTransaction(async (session) => {
    const movementType =
      direction === 'add'
        ? STOCK_MOVEMENT_TYPES.ADJUSTMENT_ADD
        : STOCK_MOVEMENT_TYPES.ADJUSTMENT_DEDUCT;

    const result = await postEggStockMovement(
      {
        date,
        movementType,
        eggCategory,
        quantityAdded: direction === 'add' ? quantity : 0,
        quantityDeducted: direction === 'deduct' ? quantity : 0,
        referenceType: 'ManualAdjustment',
        referenceId: actor._id,
        idempotencyKey: `ADJUST:${formatDateKey(date)}:${eggCategory}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
        userId: actor._id,
        remarks: reason,
      },
      session
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'EGG_STOCK_ADJUSTED',
        entityType: 'EggStock',
        entityId: result.stock._id,
        newValues: { date, eggCategory, quantity, direction, reason, closingStock: result.stock.closingStock },
        remarks: reason,
        req,
      },
      session
    );

    return result;
  });
};

module.exports = {
  getOrCreateDailyEggStock,
  postEggStockMovement,
  getCurrentEggStock,
  listEggStockHistory,
  listStockLedger,
  recordPhysicalClosingAndReverseProductivity,
  adjustEggStock,
};
