const mongoose = require('mongoose');
const { STOCK_MOVEMENT_TYPES } = require('../../../constants/enums');

const stockLedgerSchema = new mongoose.Schema(
  {
    domain: { type: String, enum: ['EGG', 'RAW_MATERIAL', 'MEDICINE', 'FINISHED_FEED'], required: true, index: true },
    itemId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    itemName: { type: String, trim: true },
    eggCategory: { type: String, enum: ['singleYolk', 'doubleYolk', 'cracked', 'mixed', null], default: null },
    referenceType: { type: String, required: true, trim: true, index: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    idempotencyKey: { type: String, required: true, unique: true, trim: true },
    movementType: { type: String, enum: Object.values(STOCK_MOVEMENT_TYPES), required: true, index: true },
    quantityAdded: { type: Number, default: 0, min: 0 },
    quantityDeducted: { type: Number, default: 0, min: 0 },
    previousBalance: { type: Number, required: true },
    newBalance: { type: Number, required: true },
    date: { type: Date, required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    approvalReference: { type: mongoose.Schema.Types.ObjectId, ref: 'StockVerification', default: null },
    remarks: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: 'stockLedger',
  }
);

stockLedgerSchema.index({ domain: 1, date: -1 });

module.exports = mongoose.models.StockLedger || mongoose.model('StockLedger', stockLedgerSchema);
