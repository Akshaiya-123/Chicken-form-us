const mongoose = require('mongoose');
const { PAYMENT_METHODS } = require('../../../constants/enums');

const supplierPaymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, required: true, unique: true, trim: true, index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', required: true, index: true },
    paymentDate: { type: Date, required: true, index: true },
    paidAmount: { type: Number, required: true, min: 0.01 },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    referenceNumber: { type: String, trim: true },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'supplierPayments',
  }
);

module.exports = mongoose.models.SupplierPayment || mongoose.model('SupplierPayment', supplierPaymentSchema);
