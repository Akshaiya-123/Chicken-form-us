const mongoose = require('mongoose');

const feedStockSchema = new mongoose.Schema(
  {
    feedName: { type: String, required: true, unique: true, trim: true, index: true },
    formulaCode: { type: String, trim: true, uppercase: true },
    latestFormula: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedFormula' },
    currentStockKg: { type: Number, default: 0, min: 0 },
    unit: { type: String, default: 'kg', trim: true },
    lastProducedAt: { type: Date },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'feedStocks',
  }
);

module.exports = mongoose.models.FeedStock || mongoose.model('FeedStock', feedStockSchema);
