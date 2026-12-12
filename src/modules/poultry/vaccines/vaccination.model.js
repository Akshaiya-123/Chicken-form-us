const mongoose = require('mongoose');

const vaccinationSchema = new mongoose.Schema(
  {
    vaccinationNumber: { type: String, required: true, unique: true, trim: true, index: true },
    vaccineName: { type: String, required: true, trim: true, index: true },
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'doses', trim: true },
    administrationDate: { type: Date, required: true, index: true },
    nextDueDate: { type: Date, index: true },
    chickBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'ChickBatch', index: true },
    growerBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'GrowerBatch', index: true },
    layerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding', index: true },
    layerAllocation: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerAllocation', index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
    expense: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense' },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'vaccinations',
  }
);

module.exports = mongoose.models.Vaccination || mongoose.model('Vaccination', vaccinationSchema);
