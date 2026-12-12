const mongoose = require('mongoose');

const layerBuildingSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true, index: true },
    name: { type: String, required: true, unique: true, trim: true },
    capacity: { type: Number, default: 0, min: 0 },
    currentChickenCount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['Active', 'Maintenance', 'Inactive'],
      default: 'Active',
      index: true,
    },
    notes: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
    collection: 'layerBuildings',
  }
);

module.exports = mongoose.models.LayerBuilding || mongoose.model('LayerBuilding', layerBuildingSchema);
