const mongoose = require('mongoose');
const { REJECTION_DECISION } = require('../../../constants/enums');

const rejectionHistorySchema = new mongoose.Schema(
  {
    decision: { type: String, enum: Object.values(REJECTION_DECISION), required: true },
    rebateAmount: { type: Number, default: 0 },
    finalPayableAmount: { type: Number, required: true },
    remarks: { type: String, trim: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const purchaseRejectionSchema = new mongoose.Schema(
  {
    rejectionNumber: { type: String, required: true, unique: true, trim: true, index: true },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', required: true, unique: true, index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    qualityCheck: { type: mongoose.Schema.Types.ObjectId, ref: 'QualityCheck', required: true },
    originalAmount: { type: Number, required: true, min: 0 },
    decision: {
      type: String,
      enum: Object.values(REJECTION_DECISION),
      default: REJECTION_DECISION.PENDING,
      index: true,
    },
    negotiatedRebate: { type: Number, default: 0, min: 0 },
    finalPayableAmount: { type: Number, required: true, min: 0 },
    negotiationRemarks: { type: String, trim: true },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    decidedAt: { type: Date },
    history: [rejectionHistorySchema],
  },
  {
    timestamps: true,
    collection: 'purchaseRejections',
  }
);

module.exports = mongoose.models.PurchaseRejection || mongoose.model('PurchaseRejection', purchaseRejectionSchema);
