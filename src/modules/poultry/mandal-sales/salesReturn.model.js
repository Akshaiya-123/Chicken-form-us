const mongoose = require('mongoose');
const { SALEABLE_EGG_CATEGORIES, VERIFICATION_STATUS } = require('../../../constants/enums');

const salesReturnSchema = new mongoose.Schema(
  {
    returnNumber: { type: String, required: true, unique: true, trim: true, index: true },
    saleChannel: { type: String, enum: ['MANDAL', 'DIRECT'], default: 'MANDAL', required: true },
    mandalSale: { type: mongoose.Schema.Types.ObjectId, ref: 'MandalSale', index: true },
    directSale: { type: mongoose.Schema.Types.ObjectId, ref: 'DirectSale', index: true },
    mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal', index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    returnDate: { type: Date, required: true, index: true },
    eggCategory: { type: String, enum: SALEABLE_EGG_CATEGORIES, required: true },
    quantity: { type: Number, required: true, min: 1 },
    reason: { type: String, trim: true },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      index: true,
    },
    verificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockVerification' },
    stockPosted: { type: Boolean, default: false, index: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
  },
  {
    timestamps: true,
    collection: 'salesReturns',
  }
);

module.exports = mongoose.models.SalesReturn || mongoose.model('SalesReturn', salesReturnSchema);
