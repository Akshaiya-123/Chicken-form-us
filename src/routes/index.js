const express = require('express');
const mongoose = require('mongoose');
const { getTransactionSupport } = require('../config/db');
const { sendSuccess } = require('../utils/apiResponse');

const authRoutes = require('../modules/auth/auth.routes');
const usersRoutes = require('../modules/users/users.routes');
const rolesRoutes = require('../modules/roles/roles.routes');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const reportsRoutes = require('../modules/reports/reports.routes');
const auditRoutes = require('../modules/audit/audit.routes');

const chicksRoutes = require('../modules/poultry/chicks/chicks.routes');
const growersRoutes = require('../modules/poultry/growers/growers.routes');
const layersRoutes = require('../modules/poultry/layers/layers.routes');
const batchTransfersRoutes = require('../modules/poultry/batch-transfers/batchTransfers.routes');
const eggProductionRoutes = require('../modules/poultry/egg-production/eggProduction.routes');
const eggStockRoutes = require('../modules/poultry/egg-stock/eggStock.routes');
const stockVerificationRoutes = require('../modules/poultry/stock-verification/stockVerification.routes');
const customersRoutes = require('../modules/poultry/customers/customers.routes');
const mandalsRoutes = require('../modules/poultry/mandals/mandals.routes');
const mandalSalesRoutes = require('../modules/poultry/mandal-sales/mandalSales.routes');
const directSalesRoutes = require('../modules/poultry/direct-sales/directSales.routes');
const receiptsRoutes = require('../modules/poultry/receipts/receipts.routes');
const tripsRoutes = require('../modules/poultry/trips/trips.routes');
const doctorsRoutes = require('../modules/poultry/doctors/doctors.routes');
const vaccinesRoutes = require('../modules/poultry/vaccines/vaccines.routes');
const expensesRoutes = require('../modules/poultry/expenses/expenses.routes');
const attendanceRoutes = require('../modules/poultry/attendance/attendance.routes');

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

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/roles', rolesRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportsRoutes);
router.use('/audit-logs', auditRoutes);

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

router.use('/feed/suppliers', suppliersRoutes);
router.use('/feed/products', productsRoutes);
router.use('/feed/medicines', medicinesRoutes);
router.use('/feed/purchases', purchasesRoutes);
router.use('/feed/weighments', weighmentsRoutes);
router.use('/feed/quality-checks', qualityChecksRoutes);
router.use('/feed/rejections', rejectionsRoutes);
router.use('/feed/receipts', feedReceiptsRoutes);
router.use('/feed/formulas', formulasRoutes);
router.use('/feed/production', feedProductionRoutes);
router.use('/feed/stock', feedStockRoutes);

module.exports = router;
