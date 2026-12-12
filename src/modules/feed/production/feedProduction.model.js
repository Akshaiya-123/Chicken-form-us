const mongoose = require('mongoose');

const consumedIngredientSchema = new mongoose.Schema(
  {
    rawMaterial: { type: mongoose.Schema.Types.ObjectId, ref: 'RawMaterial', required: true },
    rawMaterialName: { type: String, required: true, trim: true },
    quantityPerTonneKg: { type: Number, required: true },
    consumedKg: { type: Number, required: true },
    previousStockKg: { type: Number, required: true },
    newStockKg: { type: Number, required: true },
  },
  { _id: false }
);

const feedProductionSchema = new mongoose.Schema(
  {
    productionNumber: { type: String, required: true, unique: true, trim: true, index: true },
    formula: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedFormula', required: true, index: true },
    formulaName: { type: String, required: true, trim: true },
    formulaVersion: { type: Number, required: true },
    productionDate: { type: Date, required: true, index: true },
    quantityTonnes: { type: Number, required: true, min: 0.01 },
    outputKg: { type: Number, required: true, min: 1 },
    consumedIngredients: [consumedIngredientSchema],
    feedStock: { type: mongoose.Schema.Types.ObjectId, ref: 'FeedStock', required: true },
    idempotencyKey: { type: String, unique: true, sparse: true, trim: true },
    status: { type: String, enum: ['Completed'], default: 'Completed' },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'feedProductions',
  }
);

module.exports = mongoose.models.FeedProduction || mongoose.model('FeedProduction', feedProductionSchema);
