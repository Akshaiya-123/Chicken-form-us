const mongoose = require('mongoose');
const { BATCH_STATUS, VERIFICATION_STATUS } = require('../../../constants/enums');

const layerMortalitySchema = new mongoose.Schema(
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

const lifecycleEventSchema = new mongoose.Schema(
  {
    eventType: { type: String, required: true, trim: true },
    date: { type: Date, default: Date.now },
    quantity: { type: Number },
    fromLayerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding' },
    toLayerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding' },
    notes: { type: String, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: true, timestamps: false }
);

const layerAllocationSchema = new mongoose.Schema(
  {
    subBatchCode: { type: String, required: true, unique: true, trim: true, index: true },
    parentGrowerBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'GrowerBatch', required: true, index: true },
    originChickBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'ChickBatch', index: true },
    layerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding', required: true, index: true },
    allocationDate: { type: Date, required: true, index: true },
    initialQuantity: { type: Number, required: true, min: 1 },
    approvedMortality: { type: Number, default: 0, min: 0 },
    transferredOutQuantity: { type: Number, default: 0, min: 0 },
    currentQuantity: { type: Number, required: true, min: 0 },
    mortalityEntries: [layerMortalitySchema],
    lifecycleEvents: [lifecycleEventSchema],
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
    collection: 'layerAllocations',
  }
);

module.exports = mongoose.models.LayerAllocation || mongoose.model('LayerAllocation', layerAllocationSchema);
