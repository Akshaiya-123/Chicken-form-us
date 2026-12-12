const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const createBuildingSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(100),
  capacity: z.number().int().min(0).default(0),
  status: z.enum(['Active', 'Maintenance', 'Inactive']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateBuildingSchema = z.object({
  code: z.string().trim().min(2).max(30).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  capacity: z.number().int().min(0).optional(),
  status: z.enum(['Active', 'Maintenance', 'Inactive']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const allocateToLayerSchema = z.object({
  growerBatchId: objectIdSchema,
  layerBuildingId: objectIdSchema,
  subBatchCode: z.string().trim().min(2).max(60),
  allocationDate: z.coerce.date(),
  quantity: z.number().int().min(1),
  notes: z.string().trim().max(500).optional(),
});

const transferLayerSchema = z.object({
  sourceAllocationId: objectIdSchema,
  targetLayerBuildingId: objectIdSchema,
  targetSubBatchCode: z.string().trim().min(2).max(60),
  transferDate: z.coerce.date(),
  quantity: z.number().int().min(1),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

const layerMortalitySchema = z.object({
  date: z.coerce.date(),
  count: z.number().int().min(1),
  reason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
});

module.exports = {
  createBuildingSchema,
  updateBuildingSchema,
  allocateToLayerSchema,
  transferLayerSchema,
  layerMortalitySchema,
};
