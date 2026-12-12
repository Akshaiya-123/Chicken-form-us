const mongoose = require('mongoose');

const categoryQuantitiesSchema = new mongoose.Schema(
  {
    singleYolk: { type: Number, default: 0, min: 0 },
    doubleYolk: { type: Number, default: 0, min: 0 },
    cracked: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const eggStockSchema = new mongoose.Schema(
  {
    stockDate: { type: Date, required: true, unique: true, index: true },
    dateKey: { type: String, required: true, unique: true, index: true },
    openingStock: { type: Number, required: true, default: 0, min: 0 },
    eggProduction: { type: Number, required: true, default: 0, min: 0 },
    salesDeduction: { type: Number, required: true, default: 0, min: 0 },
    returnedEggs: { type: Number, required: true, default: 0, min: 0 },
    adjustments: { type: Number, required: true, default: 0 },
    closingStock: { type: Number, required: true, default: 0, min: 0 },
    physicalClosingStock: { type: Number, min: 0, default: null },
    reverseCalculatedProduction: { type: Number, default: null },
    categoryQuantities: { type: categoryQuantitiesSchema, default: () => ({}) },
    eggsPerTray: { type: Number, required: true, default: 30, min: 1 },
    trayCount: { type: Number, required: true, default: 0, min: 0 },
    looseEggs: { type: Number, required: true, default: 0, min: 0 },
    lastUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'eggStocks',
  }
);

module.exports = mongoose.models.EggStock || mongoose.model('EggStock', eggStockSchema);
