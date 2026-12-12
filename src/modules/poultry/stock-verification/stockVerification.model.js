const mongoose = require('mongoose');
const { VERIFICATION_ENTITY_TYPES, VERIFICATION_STATUS } = require('../../../constants/enums');

const verificationHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(VERIFICATION_STATUS), required: true },
    action: { type: String, required: true, trim: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    remarks: { type: String, trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const stockVerificationSchema = new mongoose.Schema(
  {
    verificationNumber: { type: String, required: true, unique: true, trim: true, index: true },
    entityType: { type: String, enum: Object.values(VERIFICATION_ENTITY_TYPES), required: true, index: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    subEntityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    entryDate: { type: Date, required: true, index: true },
    summary: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      index: true,
    },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    submittedAt: { type: Date, default: Date.now },
    verifier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, default: null },
    finalizedAt: { type: Date, default: null },
    history: [verificationHistorySchema],
  },
  {
    timestamps: true,
    collection: 'stockVerifications',
  }
);

stockVerificationSchema.index({ entityType: 1, entityId: 1, subEntityId: 1 });

module.exports = mongoose.models.StockVerification || mongoose.model('StockVerification', stockVerificationSchema);
