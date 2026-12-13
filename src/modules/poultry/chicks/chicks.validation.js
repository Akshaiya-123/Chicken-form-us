const { z } = require('zod');
const { BATCH_STATUS } = require('../../../constants/enums');

const normalizeStatus = (val) => {
  if (!val || typeof val !== 'string') return undefined;
  const match = Object.values(BATCH_STATUS).find(
    (s) => s.toLowerCase() === val.trim().toLowerCase()
  );
  return match || val;
};

const createChickBatchSchema = z
  .object({
    batchNumber: z.string().trim().min(2).max(50).optional(),
    batchCode: z.string().trim().min(2).max(50).optional(),
    supplier: z.string().trim().min(2).max(150).optional(),
    supplierName: z.string().trim().min(2).max(150).optional(),
    breed: z.string().trim().max(100).optional(),
    purchaseDate: z.coerce.date(),
    initialQuantity: z.coerce.number().int().min(1).optional(),
    quantityReceived: z.coerce.number().int().min(1).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.batchNumber && !data.batchCode) {
      ctx.addIssue({ code: 'custom', path: ['batchCode'], message: 'Batch code / batchNumber is required' });
    }
    if (!data.supplier && !data.supplierName) {
      ctx.addIssue({ code: 'custom', path: ['supplierName'], message: 'Supplier name is required' });
    }
    if (data.initialQuantity === undefined && data.quantityReceived === undefined) {
      ctx.addIssue({ code: 'custom', path: ['quantityReceived'], message: 'Initial quantity / quantityReceived is required' });
    }
  })
  .transform((data) => ({
    batchNumber: data.batchNumber || data.batchCode,
    supplier: data.supplier || data.supplierName,
    breed: data.breed || undefined,
    purchaseDate: data.purchaseDate,
    initialQuantity: data.initialQuantity ?? data.quantityReceived,
    notes: data.notes || undefined,
  }));

const updateChickBatchSchema = z
  .object({
    batchNumber: z.string().trim().min(2).max(50).optional(),
    batchCode: z.string().trim().min(2).max(50).optional(),
    supplier: z.string().trim().min(2).max(150).optional(),
    supplierName: z.string().trim().min(2).max(150).optional(),
    breed: z.string().trim().max(100).optional(),
    purchaseDate: z.coerce.date().optional(),
    initialQuantity: z.coerce.number().int().min(1).optional(),
    quantityReceived: z.coerce.number().int().min(1).optional(),
    status: z.string().trim().optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .transform((data) => {
    const out = {};
    if (data.batchNumber || data.batchCode) out.batchNumber = data.batchNumber || data.batchCode;
    if (data.supplier || data.supplierName) out.supplier = data.supplier || data.supplierName;
    if (data.breed !== undefined) out.breed = data.breed;
    if (data.purchaseDate !== undefined) out.purchaseDate = data.purchaseDate;
    if (data.initialQuantity !== undefined || data.quantityReceived !== undefined) {
      out.initialQuantity = data.initialQuantity ?? data.quantityReceived;
    }
    if (data.status !== undefined) out.status = normalizeStatus(data.status);
    if (data.notes !== undefined) out.notes = data.notes;
    return out;
  });

const recordMortalitySchema = z.object({
  date: z.coerce.date(),
  count: z.coerce.number().int().min(1),
  reason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
});

module.exports = {
  createChickBatchSchema,
  updateChickBatchSchema,
  recordMortalitySchema,
};
