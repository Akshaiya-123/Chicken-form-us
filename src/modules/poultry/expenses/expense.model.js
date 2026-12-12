const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    expenseNumber: { type: String, required: true, unique: true, trim: true, index: true },
    domain: { type: String, enum: ['POULTRY', 'FEED', 'GENERAL'], default: 'POULTRY', index: true },
    category: { type: String, required: true, trim: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, required: true, index: true },
    description: { type: String, required: true, trim: true },
    chickBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'ChickBatch' },
    growerBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'GrowerBatch' },
    layerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding' },
    referenceType: { type: String, trim: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'expenses',
  }
);

module.exports = mongoose.models.Expense || mongoose.model('Expense', expenseSchema);
