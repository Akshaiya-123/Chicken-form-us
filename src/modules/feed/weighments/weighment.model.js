const mongoose = require('mongoose');

const weighmentSchema = new mongoose.Schema(
  {
    weighmentNumber: { type: String, required: true, unique: true, trim: true, index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', required: true, unique: true, index: true },
    truckNumber: { type: String, required: true, trim: true, uppercase: true },
    grossWeight: { type: Number, required: true, min: 0.01 },
    bagDeduction: { type: Number, required: true, min: 0, default: 0 },
    netWeight: { type: Number, required: true, min: 0.01 },
    weighmentDate: { type: Date, required: true, index: true },
    notes: { type: String, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'weighments',
  }
);

module.exports = mongoose.models.Weighment || mongoose.model('Weighment', weighmentSchema);
