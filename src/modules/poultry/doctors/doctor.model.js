const mongoose = require('mongoose');

const doctorVisitSchema = new mongoose.Schema(
  {
    visitDate: { type: Date, required: true },
    purpose: { type: String, trim: true },
    diagnosis: { type: String, trim: true },
    prescription: { type: String, trim: true },
    layerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding' },
    chickBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'ChickBatch' },
    growerBatch: { type: mongoose.Schema.Types.ObjectId, ref: 'GrowerBatch' },
    consultationFee: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    specialization: { type: String, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    registrationNumber: { type: String, trim: true },
    clinicAddress: { type: String, trim: true },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
    visitHistory: [doctorVisitSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'doctors',
  }
);

module.exports = mongoose.models.Doctor || mongoose.model('Doctor', doctorSchema);
