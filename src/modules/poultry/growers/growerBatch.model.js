const mongoose = require('mongoose');
const { BATCH_STATUS, VERIFICATION_STATUS } = require('../../../constants/enums');

const growerMortalitySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    count: { type: Number, required: true, min: 1 },
    birdType: { type: String, enum: ['hen', 'cock', 'unclassified'], default: 'unclassified' },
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

const growerBatchSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true, unique: true, trim: true, index: true },
    chickBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'ChickBatch', required: true, index: true },
    transferDate: { type: Date, required: true, index: true },
    initialQuantity: { type: Number, required: true, min: 1 },
    henCount: { type: Number, default: 0, min: 0 },
    cockCount: { type: Number, default: 0, min: 0 },
    approvedMortality: { type: Number, default: 0, min: 0 },
    transferredToLayerQuantity: { type: Number, default: 0, min: 0 },
    currentQuantity: { type: Number, required: true, min: 0 },
    mortalityEntries: [growerMortalitySchema],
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
    collection: 'growerBatches',
  }
);

module.exports = mongoose.models.GrowerBatch || mongoose.model('GrowerBatch', growerBatchSchema);
