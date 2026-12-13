const express = require('express');
const { z } = require('zod');
const authenticate = require('../../middleware/authenticate');
const { requirePermissions } = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const { ACTIONS, MODULES, perm } = require('../../constants/permissions');
const { env } = require('../../config/env');
const SystemSetting = require('./systemSetting.model');
const { logAudit } = require('../../services/audit.service');

const updateSettingsSchema = z.object({
  companyName: z.string().trim().min(2).max(150).optional(),
  gstin: z.string().trim().max(30).optional(),
  contactPhone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(400).optional(),
  eggsPerTray: z.coerce.number().int().min(1).max(500).optional(),
  requireStockVerification: z.boolean().optional(),
});

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(perm(MODULES.ROLES, ACTIONS.READ)),
  asyncHandler(async (_req, res) => {
    let settings = await SystemSetting.findOne({ key: 'default' }).lean();
    if (!settings) {
      settings = await SystemSetting.create({
        key: 'default',
        companyName: 'N.S.R Poultry Farms & Feeds',
        eggsPerTray: env.eggsPerTray,
        requireStockVerification: true,
      });
    }
    return sendSuccess(res, { message: 'System settings fetched', data: settings });
  })
);

const handleUpdateSettings = asyncHandler(async (req, res) => {
  let settings = await SystemSetting.findOne({ key: 'default' });
  const prev = settings ? settings.toObject() : null;

  if (!settings) {
    settings = new SystemSetting({ key: 'default' });
  }

  Object.assign(settings, req.body);
  settings.updatedBy = req.user._id;
  await settings.save();

  await logAudit({
    userId: req.user._id,
    action: 'SYSTEM_SETTINGS_UPDATED',
    entityType: 'SystemSetting',
    entityId: settings._id,
    previousValues: prev,
    newValues: settings.toObject(),
    req,
  });

  return sendSuccess(res, { message: 'System settings updated', data: settings });
});

router.put('/', requirePermissions(perm(MODULES.ROLES, ACTIONS.UPDATE)), validate({ body: updateSettingsSchema }), handleUpdateSettings);
router.patch('/', requirePermissions(perm(MODULES.ROLES, ACTIONS.UPDATE)), validate({ body: updateSettingsSchema }), handleUpdateSettings);

module.exports = router;
