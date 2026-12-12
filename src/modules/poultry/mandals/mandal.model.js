const mongoose = require('mongoose');

const mandalSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    name: { type: String, required: true, unique: true, trim: true, index: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    customers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Customer' }],
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'mandals',
  }
);

module.exports = mongoose.models.Mandal || mongoose.model('Mandal', mandalSchema);
