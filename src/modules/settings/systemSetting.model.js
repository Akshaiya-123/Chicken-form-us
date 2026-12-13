const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    companyName: { type: String, default: 'N.S.R Poultry Farms & Feeds', trim: true },
    gstin: { type: String, default: '', trim: true, uppercase: true },
    contactPhone: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    eggsPerTray: { type: Number, default: 30, min: 1 },
    requireStockVerification: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'systemSettings',
  }
);

module.exports = mongoose.models.SystemSetting || mongoose.model('SystemSetting', systemSettingSchema);
