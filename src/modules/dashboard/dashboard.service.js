const ChickBatch = require('../poultry/chicks/chickBatch.model');
const GrowerBatch = require('../poultry/growers/growerBatch.model');
const LayerBuilding = require('../poultry/layers/layerBuilding.model');
const EggProduction = require('../poultry/egg-production/eggProduction.model');
const MandalSale = require('../poultry/mandal-sales/mandalSale.model');
const DirectSale = require('../poultry/direct-sales/directSale.model');
const Expense = require('../poultry/expenses/expense.model');
const Trip = require('../poultry/trips/trip.model');
const { getCurrentEggStock } = require('../poultry/egg-stock/eggStock.service');

const Supplier = require('../feed/suppliers/supplier.model');
const RawMaterial = require('../feed/products/rawMaterial.model');
const FeedStock = require('../feed/stock/feedStock.model');
const Purchase = require('../feed/purchases/purchase.model');
const FeedProduction = require('../feed/production/feedProduction.model');

const { VERIFICATION_STATUS, PURCHASE_STATUS } = require('../../constants/enums');
const { buildDateRangeFilter } = require('../../utils/dateUtils');

const getPoultryDashboard = async (query = {}) => {
  const { startDate, endDate } = query;
  const prodDateFilter = buildDateRangeFilter(startDate, endDate, 'productionDate');
  const saleDateFilter = buildDateRangeFilter(startDate, endDate, 'saleDate');
  const expenseDateFilter = buildDateRangeFilter(startDate, endDate, 'date');
  const tripDateFilter = buildDateRangeFilter(startDate, endDate, 'tripDate');

  const [
    chickAgg,
    growerAgg,
    layerAgg,
    eggProdAgg,
    currentEggStock,
    mandalSalesAgg,
    directSalesAgg,
    expenseAgg,
    tripAgg,
  ] = await Promise.all([
    ChickBatch.aggregate([
      {
        $group: {
          _id: null,
          totalChicks: { $sum: '$currentQuantity' },
          totalApprovedMortality: { $sum: '$approvedMortality' },
        },
      },
    ]),
    GrowerBatch.aggregate([
      {
        $group: {
          _id: null,
          totalGrowers: { $sum: '$currentQuantity' },
          totalApprovedMortality: { $sum: '$approvedMortality' },
        },
      },
    ]),
    LayerBuilding.aggregate([
      {
        $group: {
          _id: null,
          totalLayerHens: { $sum: '$currentChickenCount' },
        },
      },
    ]),
    EggProduction.aggregate([
      {
        $match: {
          ...prodDateFilter,
          verificationStatus: VERIFICATION_STATUS.APPROVED,
        },
      },
      {
        $group: {
          _id: null,
          totalEggsProduced: { $sum: '$totalCount' },
          saleableEggsProduced: { $sum: '$saleableCount' },
          singleYolk: { $sum: '$singleYolkCount' },
          doubleYolk: { $sum: '$doubleYolkCount' },
          cracked: { $sum: '$crackedEggCount' },
          rotten: { $sum: '$rottenEggCount' },
          layerMortality: { $sum: '$dailyMortality' },
        },
      },
    ]),
    getCurrentEggStock(endDate || new Date()),
    MandalSale.aggregate([
      {
        $match: {
          ...saleDateFilter,
          verificationStatus: VERIFICATION_STATUS.APPROVED,
          isCancelled: false,
        },
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' },
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$paidAmount' },
          pendingAmount: { $sum: '$pendingAmount' },
        },
      },
    ]),
    DirectSale.aggregate([
      {
        $match: {
          ...saleDateFilter,
          verificationStatus: VERIFICATION_STATUS.APPROVED,
          isCancelled: false,
        },
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalQuantity: { $sum: '$quantity' },
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$paidAmount' },
          pendingAmount: { $sum: '$pendingAmount' },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { ...expenseDateFilter, domain: { $in: ['POULTRY', 'GENERAL'] } } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' } } },
    ]),
    Trip.aggregate([
      { $match: tripDateFilter },
      { $group: { _id: null, totalAmount: { $sum: '$totalExpenses' } } },
    ]),
  ]);

  const chicks = chickAgg[0] || { totalChicks: 0, totalApprovedMortality: 0 };
  const growers = growerAgg[0] || { totalGrowers: 0, totalApprovedMortality: 0 };
  const layers = layerAgg[0] || { totalLayerHens: 0 };
  const prod = eggProdAgg[0] || {
    totalEggsProduced: 0,
    saleableEggsProduced: 0,
    singleYolk: 0,
    doubleYolk: 0,
    cracked: 0,
    rotten: 0,
    layerMortality: 0,
  };
  const mSales = mandalSalesAgg[0] || { count: 0, totalQuantity: 0, totalAmount: 0, paidAmount: 0, pendingAmount: 0 };
  const dSales = directSalesAgg[0] || { count: 0, totalQuantity: 0, totalAmount: 0, paidAmount: 0, pendingAmount: 0 };
  const directExp = expenseAgg[0]?.totalAmount || 0;
  const tripExp = tripAgg[0]?.totalAmount || 0;

  return {
    kpis: {
      totalChicks: chicks.totalChicks,
      totalGrowers: growers.totalGrowers,
      totalLayers: layers.totalLayerHens,
      dailyMortality: chicks.totalApprovedMortality + growers.totalApprovedMortality + prod.layerMortality,
      dailyEggProduction: prod.totalEggsProduced,
      totalEggStock: currentEggStock.closingStock,
      totalEggTrays: currentEggStock.trayCount,
      todaysSales: mSales.totalAmount + dSales.totalAmount,
      pendingPayments: mSales.pendingAmount + dSales.pendingAmount,
      totalExpenses: directExp + tripExp,
    },
    totalChicks: chicks.totalChicks,
    totalGrowers: growers.totalGrowers,
    totalLayerHens: layers.totalLayerHens,
    mortality: {
      chickMortality: chicks.totalApprovedMortality,
      growerMortality: growers.totalApprovedMortality,
      layerDailyMortalityInRange: prod.layerMortality,
      totalBatchMortality: chicks.totalApprovedMortality + growers.totalApprovedMortality,
    },
    eggProduction: prod,
    eggStock: {
      closingStock: currentEggStock.closingStock,
      trayCount: currentEggStock.trayCount,
      looseEggs: currentEggStock.looseEggs,
      categoryQuantities: currentEggStock.categoryQuantities,
    },
    sales: {
      mandal: mSales,
      direct: dSales,
      totalSalesAmount: mSales.totalAmount + dSales.totalAmount,
      totalPaidAmount: mSales.paidAmount + dSales.paidAmount,
      totalEggsSold: mSales.totalQuantity + dSales.totalQuantity,
    },
    outstanding: mSales.pendingAmount + dSales.pendingAmount,
    expenses: {
      operationalExpenses: directExp,
      tripExpenses: tripExp,
      totalExpenses: directExp + tripExp,
    },
  };
};

const getFeedDashboard = async (query = {}) => {
  const { startDate, endDate } = query;
  const purchaseDateFilter = buildDateRangeFilter(startDate, endDate, 'purchaseDate');
  const prodDateFilter = buildDateRangeFilter(startDate, endDate, 'productionDate');
  const expenseDateFilter = buildDateRangeFilter(startDate, endDate, 'date');

  const [
    rawMaterialAgg,
    feedStockAgg,
    purchaseAgg,
    pendingPaymentAgg,
    supplierCount,
    productionAgg,
    expenseAgg,
  ] = await Promise.all([
    RawMaterial.aggregate([
      { $match: { status: 'Active' } },
      {
        $group: {
          _id: null,
          totalMaterials: { $sum: 1 },
          totalStockKg: { $sum: '$currentStock' },
        },
      },
    ]),
    FeedStock.aggregate([
      {
        $group: {
          _id: null,
          totalFeedVariants: { $sum: 1 },
          totalStockKg: { $sum: '$currentStockKg' },
        },
      },
    ]),
    Purchase.aggregate([
      { $match: { ...purchaseDateFilter, status: PURCHASE_STATUS.FINALIZED } },
      {
        $group: {
          _id: null,
          purchaseCount: { $sum: 1 },
          totalOriginalAmount: { $sum: '$originalAmount' },
          totalRebateAmount: { $sum: '$rebateAmount' },
          totalFinalPayable: { $sum: '$finalPayableAmount' },
          totalPaid: { $sum: '$paidAmount' },
        },
      },
    ]),
    Purchase.aggregate([
      { $match: { status: PURCHASE_STATUS.FINALIZED, pendingAmount: { $gt: 0 } } },
      { $group: { _id: null, totalPendingPayments: { $sum: '$pendingAmount' }, count: { $sum: 1 } } },
    ]),
    Supplier.countDocuments({ status: 'Active' }),
    FeedProduction.aggregate([
      { $match: prodDateFilter },
      {
        $group: {
          _id: null,
          batchCount: { $sum: 1 },
          totalTonnes: { $sum: '$quantityTonnes' },
          totalOutputKg: { $sum: '$outputKg' },
        },
      },
    ]),
    Expense.aggregate([
      { $match: { ...expenseDateFilter, domain: 'FEED' } },
      { $group: { _id: null, totalAmount: { $sum: '$amount' } } },
    ]),
  ]);

  return {
    kpis: {
      totalRawMaterialStock: (rawMaterialAgg[0] || { totalStockKg: 0 }).totalStockKg,
      finishedFeedStock: (feedStockAgg[0] || { totalStockKg: 0 }).totalStockKg,
      totalPurchases: (purchaseAgg[0] || { totalFinalPayable: 0 }).totalFinalPayable,
      totalSuppliers: supplierCount,
      totalProduction: (productionAgg[0] || { totalOutputKg: 0 }).totalOutputKg,
      pendingPayments: pendingPaymentAgg[0]?.totalPendingPayments || 0,
      totalExpenses: expenseAgg[0]?.totalAmount || 0,
    },
    rawMaterialStock: rawMaterialAgg[0] || { totalMaterials: 0, totalStockKg: 0 },
    finishedFeedStock: feedStockAgg[0] || { totalFeedVariants: 0, totalStockKg: 0 },
    purchaseTotals: purchaseAgg[0] || {
      purchaseCount: 0,
      totalOriginalAmount: 0,
      totalRebateAmount: 0,
      totalFinalPayable: 0,
      totalPaid: 0,
    },
    supplierCount,
    productionTotals: productionAgg[0] || { batchCount: 0, totalTonnes: 0, totalOutputKg: 0 },
    pendingPayments: pendingPaymentAgg[0]?.totalPendingPayments || 0,
    pendingPaymentInvoicesCount: pendingPaymentAgg[0]?.count || 0,
    expenses: expenseAgg[0]?.totalAmount || 0,
  };
};

module.exports = {
  getPoultryDashboard,
  getFeedDashboard,
};
