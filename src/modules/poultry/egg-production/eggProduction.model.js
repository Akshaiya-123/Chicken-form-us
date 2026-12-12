const mongoose = require('mongoose');
const { VERIFICATION_STATUS } = require('../../../constants/enums');

const eggProductionSchema = new mongoose.Schema(
  {
    entryNumber: { type: String, required: true, unique: true, trim: true, index: true },
    productionDate: { type: Date, required: true, index: true },
    layerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding', required: true, index: true },
    layerAllocation: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerAllocation', index: true },
    growerBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'GrowerBatch', index: true },
    singleYolkCount: { type: Number, required: true, min: 0, default: 0 },
    doubleYolkCount: { type: Number, required: true, min: 0, default: 0 },
    crackedEggCount: { type: Number, required: true, min: 0, default: 0 },
    rottenEggCount: { type: Number, required: true, min: 0, default: 0 },
    totalCount: { type: Number, required: true, min: 0 },
    saleableCount: { type: Number, required: true, min: 0 },
    dailyMortality: { type: Number, min: 0, default: 0 },
    feedSuppliedKg: { type: Number, min: 0, default: 0 },
    vaccineInfo: {
      vaccineName: { type: String, trim: true },
      quantity: { type: Number, min: 0 },
      nextDueDate: { type: Date },
      notes: { type: String, trim: true },
    },
    consolidatedGroupId: { type: String, trim: true, index: true },
    notes: { type: String, trim: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      index: true,
    },
    verificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockVerification' },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: 'eggProductions',
  }
);

eggProductionSchema.index({ productionDate: -1, layerBuilding: 1 });

module.exports = mongoose.models.EggProduction || mongoose.model('EggProduction', eggProductionSchema);
