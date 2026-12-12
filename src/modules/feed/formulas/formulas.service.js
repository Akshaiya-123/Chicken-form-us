const FeedFormula = require('./feedFormula.model');
const RawMaterial = require('../products/rawMaterial.model');
const { validateFormulaIngredients } = require('../feed.calculator');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const createFormula = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    let previousFormulaDoc = null;
    if (payload.previousFormula) {
      previousFormulaDoc = await FeedFormula.findById(payload.previousFormula).session(session);
      if (!previousFormulaDoc) throw new AppError(404, 'Referenced previous formula not found');
    }

    const formulaCode = (
      payload.formulaCode ||
      previousFormulaDoc?.formulaCode ||
      (await nextCode('feedFormula', 'FFM'))
    ).toUpperCase();

    const ingredientsInput =
      payload.ingredients && payload.ingredients.length > 0
        ? payload.ingredients
        : previousFormulaDoc?.ingredients.map((i) => ({
            rawMaterial: i.rawMaterial,
            quantityKgPerTonne: i.quantityKgPerTonne,
          }));

    const formulaTotalKg = validateFormulaIngredients(ingredientsInput, 1000);

    const rmIds = ingredientsInput.map((i) => i.rawMaterial);
    const materials = await RawMaterial.find({ _id: { $in: rmIds } }).session(session);
    if (materials.length !== rmIds.length) {
      throw new AppError(404, 'One or more raw materials in formula were not found');
    }

    const latestExisting = await FeedFormula.findOne({ formulaCode })
      .sort({ versionNumber: -1 })
      .session(session);

    const nextVersion = latestExisting ? latestExisting.versionNumber + 1 : 1;
    const prevRef = previousFormulaDoc?._id || latestExisting?._id || null;

    if (latestExisting) {
      await FeedFormula.updateMany(
        { formulaCode, isLatest: true },
        { $set: { isLatest: false, status: 'Archived' } },
        { session }
      );
    }

    const [created] = await FeedFormula.create(
      [
        {
          formulaCode,
          formulaName: payload.formulaName || previousFormulaDoc?.formulaName || latestExisting?.formulaName,
          effectiveDate: payload.effectiveDate,
          versionNumber: nextVersion,
          previousFormula: prevRef,
          ingredients: ingredientsInput,
          formulaTotalKg,
          isLatest: true,
          status: 'Active',
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: nextVersion === 1 ? 'FEED_FORMULA_CREATED' : 'FEED_FORMULA_VERSION_CREATED',
        entityType: 'FeedFormula',
        entityId: created._id,
        newValues: {
          formulaCode,
          formulaName: created.formulaName,
          versionNumber: nextVersion,
          previousFormula: prevRef,
          effectiveDate: created.effectiveDate,
          formulaTotalKg,
        },
        req,
      },
      session
    );

    return FeedFormula.findById(created._id)
      .populate('ingredients.rawMaterial', 'code name unit currentStock')
      .populate('previousFormula', 'formulaCode formulaName versionNumber effectiveDate')
      .session(session);
  });
};

const listFormulas = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'effectiveDate'),
  };
  if (query.formulaCode) filter.formulaCode = query.formulaCode.toUpperCase();
  if (query.latestOnly === 'true') filter.isLatest = true;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ formulaName: regex }, { formulaCode: regex }];
  }

  const [items, total] = await Promise.all([
    FeedFormula.find(filter)
      .populate('ingredients.rawMaterial', 'code name unit currentStock')
      .populate('previousFormula', 'formulaCode versionNumber effectiveDate')
      .sort({ formulaCode: 1, versionNumber: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FeedFormula.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getFormulaById = async (id) => {
  const doc = await FeedFormula.findById(id)
    .populate('ingredients.rawMaterial', 'code name unit currentStock')
    .populate('previousFormula', 'formulaCode formulaName versionNumber effectiveDate')
    .populate('createdBy', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Feed formula not found');
  return doc;
};

const getPrefillTemplateFromFormula = async (id) => {
  const doc = await getFormulaById(id);
  return {
    previousFormula: doc._id,
    formulaCode: doc.formulaCode,
    formulaName: doc.formulaName,
    nextVersionNumber: doc.versionNumber + 1,
    ingredients: doc.ingredients.map((i) => ({
      rawMaterial: i.rawMaterial._id || i.rawMaterial,
      rawMaterialName: i.rawMaterial.name,
      rawMaterialCode: i.rawMaterial.code,
      quantityKgPerTonne: i.quantityKgPerTonne,
    })),
    formulaTotalKg: doc.formulaTotalKg,
  };
};

module.exports = {
  createFormula,
  listFormulas,
  getFormulaById,
  getPrefillTemplateFromFormula,
};
