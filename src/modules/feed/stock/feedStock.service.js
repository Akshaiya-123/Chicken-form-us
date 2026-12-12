const RawMaterial = require('../products/rawMaterial.model');
const Medicine = require('../medicines/medicine.model');
const FeedStock = require('./feedStock.model');
const StockLedger = require('../../poultry/egg-stock/stockLedger.model');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');

const getFeedStockOverview = async () => {
  const [rawMaterials, medicines, finishedFeeds] = await Promise.all([
    RawMaterial.find({ status: 'Active' }).sort({ name: 1 }).lean(),
    Medicine.find({ status: 'Active' }).sort({ name: 1 }).lean(),
    FeedStock.find().populate('latestFormula', 'formulaCode versionNumber').sort({ feedName: 1 }).lean(),
  ]);

  return {
    rawMaterials,
    medicines,
    finishedFeeds,
    totals: {
      rawMaterialStockKg: rawMaterials.reduce((s, r) => s + (r.currentStock || 0), 0),
      finishedFeedStockKg: finishedFeeds.reduce((s, f) => s + (f.currentStockKg || 0), 0),
      lowStockRawMaterials: rawMaterials.filter((r) => r.reorderLevel > 0 && r.currentStock <= r.reorderLevel),
    },
  };
};

const getFeedStockLedger = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    domain: { $in: ['RAW_MATERIAL', 'MEDICINE', 'FINISHED_FEED'] },
    ...buildDateRangeFilter(query.startDate, query.endDate, 'date'),
  };
  if (query.domain) filter.domain = query.domain;
  if (query.movementType) filter.movementType = query.movementType;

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

module.exports = {
  getFeedStockOverview,
  getFeedStockLedger,
};
