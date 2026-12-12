const { z } = require('zod');
const { objectIdSchema } = require('../../validators/common');

const poultryReportQuerySchema = z.object({
  reportType: z
    .enum([
      'daily-operations',
      'mortality',
      'egg-production',
      'egg-stock',
      'sales',
      'outstanding',
      'vaccine',
      'expenses',
      'batch-pnl',
    ])
    .default('daily-operations'),
  exportFormat: z.enum(['json', 'pdf', 'xlsx']).default('json'),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  batchId: objectIdSchema.optional(),
  layerId: objectIdSchema.optional(),
  customerId: objectIdSchema.optional(),
  salesType: z.enum(['ALL', 'MANDAL', 'DIRECT']).optional(),
});

const feedReportQuerySchema = z.object({
  reportType: z
    .enum([
      'feeder-usage',
      'supplier-details',
      'purchases',
      'pending-payments',
      'stock-status',
      'daily-summary',
      'ledger',
    ])
    .default('stock-status'),
  exportFormat: z.enum(['json', 'pdf', 'xlsx']).default('json'),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
  supplierId: objectIdSchema.optional(),
  layerId: objectIdSchema.optional(),
});

module.exports = {
  poultryReportQuerySchema,
  feedReportQuerySchema,
};
