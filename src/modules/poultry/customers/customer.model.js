const mongoose = require('mongoose');
const { CUSTOMER_TYPES } = require('../../../constants/enums');

const customerSchema = new mongoose.Schema(
  {
    customerCode: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    contactNumber: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String, trim: true },
    gstNumber: { type: String, trim: true, uppercase: true },
    customerType: { type: String, enum: CUSTOMER_TYPES, required: true, default: 'Direct', index: true },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
    openingBalance: { type: Number, default: 0 },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'customers',
  }
);

module.exports = mongoose.models.Customer || mongoose.model('Customer', customerSchema);
