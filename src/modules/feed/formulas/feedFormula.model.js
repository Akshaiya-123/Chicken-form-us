const mongoose = require('mongoose');

const formulaIngredientSchema = new mongoose.Schema(
  {
    rawMaterial: { type: mongoose.Schema.Types.ObjectId, ref: 'RawMaterial', required: true },
    quantityKgPerTonne: { type: Number, required: true, min: 0.001 },
  },
  { _id: false }
);

const feedFormulaSchema = new mongoose.Schema(
  {
    formulaCode: { type: String, required: true, trim: true, uppercase: true, index: true },
    formulaName: { type: String, required: true, trim: true, index: true },
    effectiveDate: { type: Date, required: true, index: true },
    versionNumber: { type: Number, required: true, min: 1 },
    previousFormula: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedFormula', default: null },
    ingredients: {
      type: [formulaIngredientSchema],
      required: true,
      validate: [(v) => v.length > 0, 'Formula must contain at least one raw material'],
    },
    formulaTotalKg: { type: Number, required: true, min: 1 },
    isLatest: { type: Boolean, default: true, index: true },
    status: { type: String, enum: ['Active', 'Archived'], default: 'Active' },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'feedFormulas',
  }
);

feedFormulaSchema.index({ formulaCode: 1, versionNumber: 1 }, { unique: true });

module.exports = mongoose.models.FeedFormula || mongoose.model('FeedFormula', feedFormulaSchema);
