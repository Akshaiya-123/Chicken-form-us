const mongoose = require('mongoose');
const {
  SALEABLE_EGG_CATEGORIES,
  PAYMENT_STATUS,
  VERIFICATION_STATUS,
} = require('../../../constants/enums');

const mandalSaleSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true, index: true },
    mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    saleDate: { type: Date, required: true, index: true },
    eggCategory: { type: String, enum: SALEABLE_EGG_CATEGORIES, required: true },
    quantity: { type: Number, required: true, min: 1 },
    rate: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    pendingAmount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      index: true,
    },
    verificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockVerification' },
    stockPosted: { type: Boolean, default: false, index: true },
    isCancelled: { type: Boolean, default: false, index: true },
    cancellationReason: { type: String, trim: true },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: { type: Date },
    notes: { type: String, trim: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'mandalSales',
  }
);

mandalSaleSchema.index({ mandal: 1, saleDate: -1 });

module.exports = mongoose.models.MandalSale || mongoose.model('MandalSale', mandalSaleSchema);
