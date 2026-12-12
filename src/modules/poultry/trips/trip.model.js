const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema(
  {
    tripNumber: { type: String, required: true, unique: true, trim: true, index: true },
    tripDate: { type: Date, required: true, index: true },
    vehicleNumber: { type: String, required: true, trim: true, uppercase: true },
    vehicleModel: { type: String, trim: true },
    driverName: { type: String, trim: true },
    route: { type: String, trim: true },
    mandal: { type: mongoose.Schema.Types.ObjectId, ref: 'Mandal' },
    petrolExpenses: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    salaryEntries: { type: Number, default: 0, min: 0 },
    otherExpenses: { type: Number, default: 0, min: 0 },
    totalExpenses: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'trips',
  }
);

module.exports = mongoose.models.Trip || mongoose.model('Trip', tripSchema);
