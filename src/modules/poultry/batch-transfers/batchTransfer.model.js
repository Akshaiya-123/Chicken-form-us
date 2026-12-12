const mongoose = require('mongoose');

const splitDestinationSchema = new mongoose.Schema(
  {
    subBatchCode: { type: String, required: true, trim: true },
    targetLayerBuilding: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerBuilding', required: true },
    quantity: { type: Number, required: true, min: 1 },
    layerAllocation: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerAllocation' },
  },
  { _id: false }
);

const batchTransferSchema = new mongoose.Schema(
  {
    transferNumber: { type: String, required: true, unique: true, trim: true, index: true },
    transferType: {
      type: String,
      enum: ['CHICK_TO_GROWER', 'GROWER_SPLIT_TO_LAYER', 'LAYER_TO_LAYER'],
      required: true,
      index: true,
    },
    idempotencyKey: { type: String, unique: true, sparse: true, trim: true },
    sourceModel: { type: String, enum: ['ChickBatch', 'GrowerBatch', 'LayerAllocation'], required: true },
    sourceBatchId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    parentBatchNumber: { type: String, required: true, trim: true },
    transferDate: { type: Date, required: true, index: true },
    totalTransferredQuantity: { type: Number, required: true, min: 1 },
    splits: [splitDestinationSchema],
    remarks: { type: String, trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: true,
    collection: 'batchTransfers',
  }
);

module.exports = mongoose.models.BatchTransfer || mongoose.model('BatchTransfer', batchTransferSchema);
