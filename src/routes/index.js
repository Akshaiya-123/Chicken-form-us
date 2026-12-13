const express = require('express');
const mongoose = require('mongoose');
const { getTransactionSupport } = require('../config/db');
const { sendSuccess } = require('../utils/apiResponse');
const authenticate = require('../middleware/authenticate');
const { requirePermissions } = require('../middleware/authorize');
const { ACTIONS, MODULES, perm } = require('../constants/permissions');

const authRoutes = require('../modules/auth/auth.routes');
const usersRoutes = require('../modules/users/users.routes');
const rolesRoutes = require('../modules/roles/roles.routes');
const rolesController = require('../modules/roles/roles.controller');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const dashboardController = require('../modules/dashboard/dashboard.controller');
const reportsRoutes = require('../modules/reports/reports.routes');
const reportsController = require('../modules/reports/reports.controller');
const settingsRoutes = require('../modules/settings/settings.routes');
const auditRoutes = require('../modules/audit/audit.routes');
const StockVerification = require('../modules/poultry/stock-verification/stockVerification.model');
const { VERIFICATION_STATUS } = require('../constants/enums');

const chicksRoutes = require('../modules/poultry/chicks/chicks.routes');
const growersRoutes = require('../modules/poultry/growers/growers.routes');
const layersRoutes = require('../modules/poultry/layers/layers.routes');
const layersController = require('../modules/poultry/layers/layers.controller');
const batchTransfersRoutes = require('../modules/poultry/batch-transfers/batchTransfers.routes');
const eggProductionRoutes = require('../modules/poultry/egg-production/eggProduction.routes');
const eggStockRoutes = require('../modules/poultry/egg-stock/eggStock.routes');
const stockVerificationRoutes = require('../modules/poultry/stock-verification/stockVerification.routes');
const customersRoutes = require('../modules/poultry/customers/customers.routes');
const mandalsRoutes = require('../modules/poultry/mandals/mandals.routes');
const mandalSalesRoutes = require('../modules/poultry/mandal-sales/mandalSales.routes');
const mandalSalesController = require('../modules/poultry/mandal-sales/mandalSales.controller');
const directSalesRoutes = require('../modules/poultry/direct-sales/directSales.routes');
const receiptsRoutes = require('../modules/poultry/receipts/receipts.routes');
const tripsRoutes = require('../modules/poultry/trips/trips.routes');
const doctorsRoutes = require('../modules/poultry/doctors/doctors.routes');
const doctorsController = require('../modules/poultry/doctors/doctors.controller');
const vaccinesRoutes = require('../modules/poultry/vaccines/vaccines.routes');
const expensesRoutes = require('../modules/poultry/expenses/expenses.routes');
const attendanceRoutes = require('../modules/poultry/attendance/attendance.routes');
const attendanceController = require('../modules/poultry/attendance/attendance.controller');

const suppliersRoutes = require('../modules/feed/suppliers/suppliers.routes');
const productsRoutes = require('../modules/feed/products/products.routes');
const medicinesRoutes = require('../modules/feed/medicines/medicines.routes');
const purchasesRoutes = require('../modules/feed/purchases/purchases.routes');
const weighmentsRoutes = require('../modules/feed/weighments/weighments.routes');
const qualityChecksRoutes = require('../modules/feed/quality-checks/qualityChecks.routes');
const rejectionsRoutes = require('../modules/feed/rejections/rejections.routes');
const feedReceiptsRoutes = require('../modules/feed/receipts/receipts.routes');
const formulasRoutes = require('../modules/feed/formulas/formulas.routes');
const feedProductionRoutes = require('../modules/feed/production/production.routes');
const feedStockRoutes = require('../modules/feed/stock/feedStock.routes');

const router = express.Router();

router.get('/health', (_req, res) => {
  const dbStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const dbStatus = dbStateMap[mongoose.connection.readyState] || 'unknown';
  const txSupport = getTransactionSupport();

  return sendSuccess(res, {
    message: 'N.S.R Poultry Farms & Feeds Backend API is healthy',
    data: {
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        status: dbStatus,
        transactionsSupported: txSupport.supported,
        topology: txSupport.topology,
      },
      timestamp: new Date().toISOString(),
    },
  });
});

// Core Auth, RBAC, Dashboard, Reports & Audit
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/roles', rolesRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportsRoutes);
router.use('/audit-logs', auditRoutes);

// Admin aliases expected by frontend
router.use('/admin/users', usersRoutes);
router.use('/admin/roles', rolesRoutes);
router.use('/admin/settings', settingsRoutes);
router.get('/admin/permissions', authenticate, requirePermissions(perm(MODULES.ROLES, ACTIONS.READ)), rolesController.getPermissions);
router.get('/notifications', authenticate, async (_req, res, next) => {
  try {
    const pending = await StockVerification.find({ status: VERIFICATION_STATUS.PENDING })
      .sort({ submittedAt: -1 })
      .limit(15)
      .lean();
    const items = pending.map((v) => ({
      id: v._id,
      _id: v._id,
      title: `Pending Verification: ${v.verificationNumber}`,
      message: `${v.entityType} awaiting Stock Verifier approval`,
      read: false,
      createdAt: v.submittedAt || v.createdAt,
    }));
    return sendSuccess(res, { message: 'Notifications fetched', data: items });
  } catch (err) {
    return next(err);
  }
});

// Primary Poultry API routes
router.use('/poultry/chicks', chicksRoutes);
router.use('/poultry/growers', growersRoutes);
router.use('/poultry/layers', layersRoutes);
router.use('/poultry/batch-transfers', batchTransfersRoutes);
router.use('/poultry/egg-production', eggProductionRoutes);
router.use('/poultry/stock', eggStockRoutes);
router.use('/poultry/egg-stock', eggStockRoutes);
router.use('/poultry/stock-verification', stockVerificationRoutes);
router.use('/poultry/customers', customersRoutes);
router.use('/poultry/mandals', mandalsRoutes);
router.use('/poultry/mandal-sales', mandalSalesRoutes);
router.use('/poultry/direct-sales', directSalesRoutes);
router.use('/poultry/receipts', receiptsRoutes);
router.use('/poultry/trips', tripsRoutes);
router.use('/poultry/doctors', doctorsRoutes);
router.use('/poultry/vaccines', vaccinesRoutes);
router.use('/poultry/expenses', expensesRoutes);
router.use('/poultry/attendance', attendanceRoutes);

// Frontend /farm/* & top-level Sales aliases
router.get('/farm/dashboard', authenticate, requirePermissions(perm(MODULES.DASHBOARD, ACTIONS.READ)), dashboardController.getPoultry);
router.use('/farm/chicks', chicksRoutes);
router.use('/farm/growers', growersRoutes);
router.use('/farm/layers', layersRoutes);
router.get('/farm/layer-buildings', authenticate, requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), layersController.getBuildings);
router.post('/farm/layer-buildings', authenticate, requirePermissions(perm(MODULES.LAYERS, ACTIONS.CREATE)), layersController.createBuilding);
router.get('/farm/layer-buildings/:id', authenticate, requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), layersController.getBuilding);
router.put('/farm/layer-buildings/:id', authenticate, requirePermissions(perm(MODULES.LAYERS, ACTIONS.UPDATE)), layersController.updateBuilding);
router.patch('/farm/layer-buildings/:id', authenticate, requirePermissions(perm(MODULES.LAYERS, ACTIONS.UPDATE)), layersController.updateBuilding);
router.use('/farm/egg-production', eggProductionRoutes);
router.use('/farm/daily-entries', eggProductionRoutes);
router.use('/farm/egg-stock', eggStockRoutes);
router.use('/farm/stock-verifications', stockVerificationRoutes);
router.use('/farm/doctors', doctorsRoutes);
router.post('/farm/doctor-visits', authenticate, requirePermissions(perm(MODULES.DOCTORS, ACTIONS.CREATE)), (req, res, next) => {
  req.params.id = req.body.doctorId || req.body.doctor;
  return doctorsController.addVisit(req, res, next);
});
router.use('/farm/vaccines', vaccinesRoutes);
router.use('/farm/expenses', expensesRoutes);
router.use('/farm/attendance', attendanceRoutes);
router.get('/farm/employees', authenticate, requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.READ)), attendanceController.getEmployees);
router.post('/farm/employees', authenticate, requirePermissions(perm(MODULES.ATTENDANCE, ACTIONS.CREATE)), attendanceController.createEmployee);
router.use('/farm/trips', tripsRoutes);

router.use('/customers', customersRoutes);
router.use('/mandals', mandalsRoutes);
router.use('/mandal-sales', mandalSalesRoutes);
router.use('/direct-sales', directSalesRoutes);
router.use('/sales/receipts', receiptsRoutes);
router.use('/sales', mandalSalesRoutes);
router.get('/sales', authenticate, requirePermissions(perm(MODULES.MANDAL_SALES, ACTIONS.READ)), mandalSalesController.getSales);

// Poultry Feed API routes + frontend aliases
router.get('/feed/dashboard', authenticate, requirePermissions(perm(MODULES.DASHBOARD, ACTIONS.READ)), dashboardController.getFeed);
router.use('/feed/suppliers', suppliersRoutes);
router.use('/feed/products', productsRoutes);
router.use('/feed/raw-materials', productsRoutes);
router.use('/feed/medicines', medicinesRoutes);
router.use('/feed/purchases', purchasesRoutes);
router.use('/feed/weighments', weighmentsRoutes);
router.use('/feed/quality-checks', qualityChecksRoutes);
router.use('/feed/quality-inspections', qualityChecksRoutes);
router.use('/feed/rejections', rejectionsRoutes);
router.use('/feed/purchase-rejections', rejectionsRoutes);
router.use('/feed/receipts', feedReceiptsRoutes);
router.use('/feed/supplier-payments', feedReceiptsRoutes);
router.use('/feed/formulas', formulasRoutes);
router.use('/feed/production', feedProductionRoutes);
router.use('/feed/stock', feedStockRoutes);
router.get('/feed/reports', authenticate, requirePermissions(perm(MODULES.REPORTS, ACTIONS.READ)), reportsController.getFeedReport);

module.exports = router;
