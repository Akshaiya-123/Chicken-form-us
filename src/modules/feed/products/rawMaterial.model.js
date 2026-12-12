const mongoose = require('mongoose');

const rawMaterialSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    name: { type: String, required: true, unique: true, trim: true, index: true },
    category: { type: String, required: true, trim: true, index: true },
    suppliers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' }],
    unit: { type: String, required: true, default: 'kg', trim: true },
    currentStock: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 0, min: 0 },
    lastPurchaseRate: { type: Number, default: 0, min: 0 },
    lastWeighment: {
      truckNumber: { type: String, trim: true },
      grossWeight: { type: Number, min: 0 },
      bagDeduction: { type: Number, min: 0 },
      netWeight: { type: Number, min: 0 },
      recordedAt: { type: Date },
    },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'rawMaterials',
  }
);

module.exports = mongoose.models.RawMaterial || mongoose.model('RawMaterial', rawMaterialSchema);
