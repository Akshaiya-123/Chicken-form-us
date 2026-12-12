const mongoose = require('mongoose');
const { PAYMENT_METHODS } = require('../../../constants/enums');

const receiptSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true, index: true },
    saleChannel: { type: String, enum: ['MANDAL', 'DIRECT'], required: true, index: true },
    mandalSale: { type: mongoose.Schema.Types.ObjectId, ref: 'MandalSale', index: true },
    directSale: { type: mongoose.Schema.Types.ObjectId, ref: 'DirectSale', index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    receiptDate: { type: Date, required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    referenceNumber: { type: String, trim: true },
    notes: { type: String, trim: true },
    isCancelled: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'receipts',
  }
);

module.exports = mongoose.models.Receipt || mongoose.model('Receipt', receiptSchema);
