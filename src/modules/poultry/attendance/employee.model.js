const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: { type: String, required: true, unique: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, trim: true },
    designation: { type: String, required: true, trim: true },
    department: { type: String, enum: ['Poultry', 'Feed', 'Sales', 'Admin'], default: 'Poultry' },
    joinDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'employees',
  }
);

module.exports = mongoose.models.Employee || mongoose.model('Employee', employeeSchema);
