const mongoose = require('mongoose');
const { PURCHASE_STATUS, QUALITY_STATUS, PAYMENT_STATUS } = require('../../../constants/enums');

const purchaseItemSchema = new mongoose.Schema(
  {
    rawMaterial: { type: mongoose.Schema.Types.ObjectId, ref: 'RawMaterial', required: true },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String, default: 'kg', trim: true },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const purchaseSchema = new mongoose.Schema(
  {
    purchaseNumber: { type: String, required: true, unique: true, trim: true, index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    purchaseDate: { type: Date, required: true, index: true },
    items: { type: [purchaseItemSchema], required: true, validate: [(v) => v.length > 0, 'At least one item is required'] },
    originalAmount: { type: Number, required: true, min: 0 },
    rebateAmount: { type: Number, default: 0, min: 0 },
    finalPayableAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    pendingAmount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
      index: true,
    },
    truckNumber: { type: String, trim: true, uppercase: true },
    weighment: { type: mongoose.Schema.Types.ObjectId, ref: 'Weighment' },
    qualityCheck: { type: mongoose.Schema.Types.ObjectId, ref: 'QualityCheck' },
    rejection: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseRejection' },
    qualityStatus: {
      type: String,
      enum: Object.values(QUALITY_STATUS),
      default: QUALITY_STATUS.PENDING,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(PURCHASE_STATUS),
      default: PURCHASE_STATUS.PENDING_WEIGHMENT,
      index: true,
    },
    stockPosted: { type: Boolean, default: false, index: true },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    finalizedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'purchases',
  }
);

module.exports = mongoose.models.Purchase || mongoose.model('Purchase', purchaseSchema);
