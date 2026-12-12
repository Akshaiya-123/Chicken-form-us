const mongoose = require('mongoose');
const { BATCH_STATUS, VERIFICATION_STATUS } = require('../../../constants/enums');

const chickMortalitySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    count: { type: Number, required: true, min: 1 },
    reason: { type: String, trim: true },
    notes: { type: String, trim: true },
    status: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
    },
    verificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockVerification' },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
  },
  { timestamps: true }
);

const chickBatchSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true, unique: true, trim: true, index: true },
    supplier: { type: String, required: true, trim: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    breed: { type: String, trim: true },
    purchaseDate: { type: Date, required: true, index: true },
    initialQuantity: { type: Number, required: true, min: 1 },
    approvedMortality: { type: Number, default: 0, min: 0 },
    transferredQuantity: { type: Number, default: 0, min: 0 },
    currentQuantity: { type: Number, required: true, min: 0 },
    mortalityEntries: [chickMortalitySchema],
    status: {
      type: String,
      enum: Object.values(BATCH_STATUS),
      default: BATCH_STATUS.ACTIVE,
      index: true,
    },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'chickBatches',
  }
);

module.exports = mongoose.models.ChickBatch || mongoose.model('ChickBatch', chickBatchSchema);
