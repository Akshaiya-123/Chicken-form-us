const mongoose = require('mongoose');
const { QUALITY_STATUS } = require('../../../constants/enums');

const qualityCheckSchema = new mongoose.Schema(
  {
    checkNumber: { type: String, required: true, unique: true, trim: true, index: true },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', required: true, unique: true, index: true },
    weighment: { type: mongoose.Schema.Types.ObjectId, ref: 'Weighment', required: true },
    qualityStatus: {
      type: String,
      enum: [QUALITY_STATUS.APPROVED, QUALITY_STATUS.REJECTED],
      required: true,
    },
    inspectionNotes: { type: String, trim: true },
    inspector: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    inspectionDate: { type: Date, required: true, default: Date.now },
  },
  {
    timestamps: true,
    collection: 'qualityChecks',
  }
);

module.exports = mongoose.models.QualityCheck || mongoose.model('QualityCheck', qualityCheckSchema);
