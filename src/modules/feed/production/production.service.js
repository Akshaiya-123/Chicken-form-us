const FeedProduction = require('./feedProduction.model');
const FeedFormula = require('../formulas/feedFormula.model');
const RawMaterial = require('../products/rawMaterial.model');
const FeedStock = require('../stock/feedStock.model');
const StockLedger = require('../../poultry/egg-stock/stockLedger.model');
const { STOCK_MOVEMENT_TYPES } = require('../../../constants/enums');
const { calculateProductionRequirements } = require('../feed.calculator');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const previewProduction = async ({ formulaId, quantityTonnes }) => {
  const formula = await FeedFormula.findById(formulaId)
    .populate('ingredients.rawMaterial', 'code name unit currentStock')
    .lean();
  if (!formula) throw new AppError(404, 'Feed formula not found');

  const calc = calculateProductionRequirements({
    ingredients: formula.ingredients.map((i) => ({
      rawMaterial: i.rawMaterial._id,
      quantityKgPerTonne: i.quantityKgPerTonne,
    })),
    quantityTonnes,
  });

  const matMap = new Map(formula.ingredients.map((i) => [String(i.rawMaterial._id), i.rawMaterial]));

  const checks = calc.requirements.map((reqItem) => {
    const mat = matMap.get(String(reqItem.rawMaterial));
    const availableKg = mat ? mat.currentStock : 0;
    return {
      rawMaterialId: reqItem.rawMaterial,
      code: mat?.code,
      name: mat?.name,
      quantityKgPerTonne: reqItem.quantityKgPerTonne,
      requiredKg: reqItem.requiredKg,
      availableKg,
      sufficient: availableKg >= reqItem.requiredKg,
      shortfallKg: Math.max(0, Number((reqItem.requiredKg - availableKg).toFixed(3))),
    };
  });

  return {
    formulaId: formula._id,
    formulaName: formula.formulaName,
    versionNumber: formula.versionNumber,
    quantityTonnes: calc.quantityTonnes,
    outputKg: calc.outputKg,
    canProduce: checks.every((c) => c.sufficient),
    ingredients: checks,
  };
};

const executeProduction = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    if (payload.idempotencyKey) {
      const existing = await FeedProduction.findOne({ idempotencyKey: payload.idempotencyKey }).session(session);
      if (existing) {
        return { duplicate: true, production: existing };
      }
    }

    const formula = await FeedFormula.findById(payload.formulaId).session(session);
    if (!formula) throw new AppError(404, 'Feed formula not found');

    const calc = calculateProductionRequirements({
      ingredients: formula.ingredients,
      quantityTonnes: payload.quantityTonnes,
    });

    const rmIds = calc.requirements.map((r) => r.rawMaterial);
    const materials = await RawMaterial.find({ _id: { $in: rmIds } }).session(session);
    const matMap = new Map(materials.map((m) => [String(m._id), m]));

    const shortfalls = [];
    for (const reqItem of calc.requirements) {
      const mat = matMap.get(String(reqItem.rawMaterial));
      if (!mat) throw new AppError(404, `Raw material ${reqItem.rawMaterial} not found`);
      if (mat.currentStock < reqItem.requiredKg) {
        shortfalls.push({
          rawMaterial: mat.name,
          requiredKg: reqItem.requiredKg,
          availableKg: mat.currentStock,
        });
      }
    }

    if (shortfalls.length > 0) {
      throw new AppError(
        400,
        'Insufficient raw material stock for feed production',
        { shortfalls },
        'INSUFFICIENT_RAW_MATERIAL_STOCK'
      );
    }

    const productionNumber = await nextCode('feedProduction', 'FPR', session);
    const productionDate = payload.productionDate || new Date();
    const consumedIngredients = [];

    for (const reqItem of calc.requirements) {
      const mat = matMap.get(String(reqItem.rawMaterial));
      const prevStock = mat.currentStock;
      const newStock = Number((prevStock - reqItem.requiredKg).toFixed(3));
      mat.currentStock = newStock;
      mat.updatedBy = actor._id;
      await mat.save({ session });

      consumedIngredients.push({
        rawMaterial: mat._id,
        rawMaterialName: mat.name,
        quantityPerTonneKg: reqItem.quantityKgPerTonne,
        consumedKg: reqItem.requiredKg,
        previousStockKg: prevStock,
        newStockKg: newStock,
      });

      await StockLedger.create(
        [
          {
            domain: 'RAW_MATERIAL',
            itemId: mat._id,
            itemName: mat.name,
            referenceType: 'FeedProduction',
            referenceId: formula._id,
            idempotencyKey: `FEED_PROD:${productionNumber}:CONSUME:${mat._id}`,
            movementType: STOCK_MOVEMENT_TYPES.FEED_PRODUCTION_CONSUME,
            quantityAdded: 0,
            quantityDeducted: reqItem.requiredKg,
            previousBalance: prevStock,
            newBalance: newStock,
            date: productionDate,
            user: actor._id,
            remarks: `Consumed for ${productionNumber} (${formula.formulaName} v${formula.versionNumber})`,
          },
        ],
        { session }
      );
    }

    let feedStock = await FeedStock.findOne({ feedName: formula.formulaName }).session(session);
    const prevFeedBalance = feedStock ? feedStock.currentStockKg : 0;
    const newFeedBalance = Number((prevFeedBalance + calc.outputKg).toFixed(3));

    if (!feedStock) {
      [feedStock] = await FeedStock.create(
        [
          {
            feedName: formula.formulaName,
            formulaCode: formula.formulaCode,
            latestFormula: formula._id,
            currentStockKg: newFeedBalance,
            unit: 'kg',
            lastProducedAt: productionDate,
            updatedBy: actor._id,
          },
        ],
        { session }
      );
    } else {
      feedStock.formulaCode = formula.formulaCode;
      feedStock.latestFormula = formula._id;
      feedStock.currentStockKg = newFeedBalance;
      feedStock.lastProducedAt = productionDate;
      feedStock.updatedBy = actor._id;
      await feedStock.save({ session });
    }

    const [production] = await FeedProduction.create(
      [
        {
          productionNumber,
          formula: formula._id,
          formulaName: formula.formulaName,
          formulaVersion: formula.versionNumber,
          productionDate,
          quantityTonnes: calc.quantityTonnes,
          outputKg: calc.outputKg,
          consumedIngredients,
          feedStock: feedStock._id,
          idempotencyKey: payload.idempotencyKey,
          status: 'Completed',
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await StockLedger.create(
      [
        {
          domain: 'FINISHED_FEED',
          itemId: feedStock._id,
          itemName: feedStock.feedName,
          referenceType: 'FeedProduction',
          referenceId: production._id,
          idempotencyKey: `FEED_PROD:${productionNumber}:OUTPUT:${feedStock._id}`,
          movementType: STOCK_MOVEMENT_TYPES.FEED_PRODUCTION_OUTPUT,
          quantityAdded: calc.outputKg,
          quantityDeducted: 0,
          previousBalance: prevFeedBalance,
          newBalance: newFeedBalance,
          date: productionDate,
          user: actor._id,
          remarks: `Produced ${calc.outputKg} kg (${calc.quantityTonnes} T) via ${productionNumber}`,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'FEED_PRODUCTION_COMPLETED',
        entityType: 'FeedProduction',
        entityId: production._id,
        newValues: {
          productionNumber,
          formulaName: formula.formulaName,
          formulaVersion: formula.versionNumber,
          quantityTonnes: calc.quantityTonnes,
          outputKg: calc.outputKg,
          newFeedStockKg: newFeedBalance,
        },
        req,
      },
      session
    );

    return { duplicate: false, production, feedStock };
  });
};

const listProductions = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'productionDate'),
  };
  if (query.formulaId) filter.formula = query.formulaId;

  const [items, total] = await Promise.all([
    FeedProduction.find(filter)
      .populate('formula', 'formulaCode formulaName versionNumber')
      .populate('feedStock', 'feedName currentStockKg')
      .populate('createdBy', 'name email')
      .sort({ productionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FeedProduction.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getProductionById = async (id) => {
  const doc = await FeedProduction.findById(id)
    .populate('formula', 'formulaCode formulaName versionNumber effectiveDate')
    .populate('feedStock', 'feedName currentStockKg')
    .populate('createdBy', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Feed production record not found');
  return doc;
};

module.exports = {
  previewProduction,
  executeProduction,
  listProductions,
  getProductionById,
};
