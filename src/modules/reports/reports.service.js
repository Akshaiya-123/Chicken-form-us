const ChickBatch = require('../poultry/chicks/chickBatch.model');
const GrowerBatch = require('../poultry/growers/growerBatch.model');
const LayerAllocation = require('../poultry/layers/layerAllocation.model');
const EggProduction = require('../poultry/egg-production/eggProduction.model');
const EggStock = require('../poultry/egg-stock/eggStock.model');
const StockLedger = require('../poultry/egg-stock/stockLedger.model');
const MandalSale = require('../poultry/mandal-sales/mandalSale.model');
const DirectSale = require('../poultry/direct-sales/directSale.model');
const Vaccination = require('../poultry/vaccines/vaccination.model');
const Expense = require('../poultry/expenses/expense.model');

const Supplier = require('../feed/suppliers/supplier.model');
const RawMaterial = require('../feed/products/rawMaterial.model');
const Purchase = require('../feed/purchases/purchase.model');
const FeedProduction = require('../feed/production/feedProduction.model');
const FeedStock = require('../feed/stock/feedStock.model');

const { VERIFICATION_STATUS, PURCHASE_STATUS } = require('../../constants/enums');
const { buildDateRangeFilter } = require('../../utils/dateUtils');
const AppError = require('../../utils/AppError');

const getPoultryReport = async (query = {}) => {
  const reportType = query.reportType || 'daily-operations';
  const { startDate, endDate, batchId, layerId, customerId, salesType } = query;

  switch (reportType) {
    case 'daily-operations':
    case 'egg-production': {
      const filter = {
        ...buildDateRangeFilter(startDate, endDate, 'productionDate'),
        verificationStatus: VERIFICATION_STATUS.APPROVED,
      };
      if (layerId) filter.layerBuilding = layerId;
      if (batchId) filter.growerBatch = batchId;

      const records = await EggProduction.find(filter)
        .populate('layerBuilding', 'code name')
        .populate('layerAllocation', 'subBatchCode')
        .populate('growerBatch', 'batchNumber')
        .sort({ productionDate: -1 })
        .lean();

      const rows = records.map((r) => ({
        entryNumber: r.entryNumber,
        productionDate: r.productionDate,
        layer: r.layerBuilding?.name || '',
        subBatch: r.layerAllocation?.subBatchCode || '',
        singleYolkCount: r.singleYolkCount,
        doubleYolkCount: r.doubleYolkCount,
        crackedEggCount: r.crackedEggCount,
        rottenEggCount: r.rottenEggCount,
        saleableCount: r.saleableCount,
        totalCount: r.totalCount,
        dailyMortality: r.dailyMortality || 0,
        feedSuppliedKg: r.feedSuppliedKg || 0,
      }));

      return {
        title: reportType === 'daily-operations' ? 'Poultry Daily Operations Report' : 'Egg Production Report',
        columns: [
          { key: 'entryNumber', label: 'Entry #' },
          { key: 'productionDate', label: 'Date' },
          { key: 'layer', label: 'Layer' },
          { key: 'subBatch', label: 'Sub-Batch' },
          { key: 'singleYolkCount', label: 'Single Yolk' },
          { key: 'doubleYolkCount', label: 'Double Yolk' },
          { key: 'crackedEggCount', label: 'Cracked' },
          { key: 'rottenEggCount', label: 'Rotten' },
          { key: 'totalCount', label: 'Total Eggs' },
          { key: 'dailyMortality', label: 'Mortality' },
          { key: 'feedSuppliedKg', label: 'Feed (kg)' },
        ],
        summary: {
          recordsCount: rows.length,
          totalEggs: rows.reduce((s, r) => s + r.totalCount, 0),
          totalSaleable: rows.reduce((s, r) => s + r.saleableCount, 0),
          totalMortality: rows.reduce((s, r) => s + r.dailyMortality, 0),
          totalFeedSuppliedKg: rows.reduce((s, r) => s + r.feedSuppliedKg, 0),
        },
        rows,
      };
    }

    case 'mortality': {
      const [chicks, growers, layers] = await Promise.all([
        ChickBatch.find(batchId ? { _id: batchId } : {}).lean(),
        GrowerBatch.find(batchId ? { _id: batchId } : {}).lean(),
        LayerAllocation.find(layerId ? { layerBuilding: layerId } : {}).populate('layerBuilding', 'name').lean(),
      ]);

      const rows = [];
      const inRange = (d) => {
        const dt = new Date(d).getTime();
        if (startDate && dt < new Date(startDate).getTime()) return false;
        if (endDate && dt > new Date(endDate).getTime()) return false;
        return true;
      };

      chicks.forEach((b) =>
        (b.mortalityEntries || [])
          .filter((m) => m.status === VERIFICATION_STATUS.APPROVED && inRange(m.date))
          .forEach((m) =>
            rows.push({ stage: 'Chick', batch: b.batchNumber, date: m.date, count: m.count, reason: m.reason || '' })
          )
      );
      growers.forEach((b) =>
        (b.mortalityEntries || [])
          .filter((m) => m.status === VERIFICATION_STATUS.APPROVED && inRange(m.date))
          .forEach((m) =>
            rows.push({ stage: 'Grower', batch: b.batchNumber, date: m.date, count: m.count, reason: m.reason || '' })
          )
      );
      layers.forEach((a) =>
        (a.mortalityEntries || [])
          .filter((m) => m.status === VERIFICATION_STATUS.APPROVED && inRange(m.date))
          .forEach((m) =>
            rows.push({
              stage: `Layer (${a.layerBuilding?.name || ''})`,
              batch: a.subBatchCode,
              date: m.date,
              count: m.count,
              reason: m.reason || '',
            })
          )
      );

      return {
        title: 'Poultry Mortality Report',
        columns: [
          { key: 'stage', label: 'Stage' },
          { key: 'batch', label: 'Batch' },
          { key: 'date', label: 'Date' },
          { key: 'count', label: 'Count' },
          { key: 'reason', label: 'Reason' },
        ],
        summary: {
          entriesCount: rows.length,
          totalMortality: rows.reduce((s, r) => s + r.count, 0),
        },
        rows,
      };
    }

    case 'egg-stock': {
      const filter = buildDateRangeFilter(startDate, endDate, 'stockDate');
      const docs = await EggStock.find(filter).sort({ stockDate: -1 }).lean();
      const rows = docs.map((d) => ({
        dateKey: d.dateKey,
        openingStock: d.openingStock,
        eggProduction: d.eggProduction,
        returnedEggs: d.returnedEggs,
        salesDeduction: d.salesDeduction,
        adjustments: d.adjustments,
        closingStock: d.closingStock,
        trayCount: d.trayCount,
        looseEggs: d.looseEggs,
      }));
      return {
        title: 'Egg Stock Report',
        columns: [
          { key: 'dateKey', label: 'Date' },
          { key: 'openingStock', label: 'Opening' },
          { key: 'eggProduction', label: 'Production' },
          { key: 'returnedEggs', label: 'Returns' },
          { key: 'salesDeduction', label: 'Sales' },
          { key: 'adjustments', label: 'Adjustments' },
          { key: 'closingStock', label: 'Closing' },
          { key: 'trayCount', label: 'Trays' },
        ],
        summary: { daysCount: rows.length },
        rows,
      };
    }

    case 'sales':
    case 'outstanding': {
      const baseFilter = {
        ...buildDateRangeFilter(startDate, endDate, 'saleDate'),
        verificationStatus: VERIFICATION_STATUS.APPROVED,
        isCancelled: false,
      };
      if (customerId) baseFilter.customer = customerId;
      if (reportType === 'outstanding') baseFilter.pendingAmount = { $gt: 0 };

      const includeMandal = !salesType || salesType === 'ALL' || salesType === 'MANDAL';
      const includeDirect = !salesType || salesType === 'ALL' || salesType === 'DIRECT';

      const [mSales, dSales] = await Promise.all([
        includeMandal
          ? MandalSale.find(baseFilter).populate('mandal', 'name').populate('customer', 'name').sort({ saleDate: -1 }).lean()
          : [],
        includeDirect
          ? DirectSale.find(baseFilter).populate('customer', 'name').sort({ saleDate: -1 }).lean()
          : [],
      ]);

      const rows = [
        ...mSales.map((s) => ({
          channel: 'Mandal',
          invoiceNumber: s.invoiceNumber,
          saleDate: s.saleDate,
          mandal: s.mandal?.name || '',
          customer: s.customer?.name || '',
          eggCategory: s.eggCategory,
          quantity: s.quantity,
          rate: s.rate,
          totalAmount: s.totalAmount,
          paidAmount: s.paidAmount,
          pendingAmount: s.pendingAmount,
          paymentStatus: s.paymentStatus,
        })),
        ...dSales.map((s) => ({
          channel: 'Direct',
          invoiceNumber: s.invoiceNumber,
          saleDate: s.saleDate,
          mandal: '-',
          customer: s.customer?.name || '',
          eggCategory: s.eggCategory,
          quantity: s.quantity,
          rate: s.rate,
          totalAmount: s.totalAmount,
          paidAmount: s.paidAmount,
          pendingAmount: s.pendingAmount,
          paymentStatus: s.paymentStatus,
        })),
      ];

      return {
        title: reportType === 'outstanding' ? 'Poultry Outstanding Report' : 'Poultry Sales Report',
        columns: [
          { key: 'channel', label: 'Channel' },
          { key: 'invoiceNumber', label: 'Invoice #' },
          { key: 'saleDate', label: 'Date' },
          { key: 'mandal', label: 'Mandal' },
          { key: 'customer', label: 'Customer' },
          { key: 'quantity', label: 'Qty' },
          { key: 'totalAmount', label: 'Total' },
          { key: 'paidAmount', label: 'Paid' },
          { key: 'pendingAmount', label: 'Pending' },
          { key: 'paymentStatus', label: 'Status' },
        ],
        summary: {
          invoicesCount: rows.length,
          totalQuantity: rows.reduce((s, r) => s + r.quantity, 0),
          totalBilled: rows.reduce((s, r) => s + r.totalAmount, 0),
          totalPaid: rows.reduce((s, r) => s + r.paidAmount, 0),
          totalOutstanding: rows.reduce((s, r) => s + r.pendingAmount, 0),
        },
        rows,
      };
    }

    case 'vaccine': {
      const filter = buildDateRangeFilter(startDate, endDate, 'administrationDate');
      if (layerId) filter.layerBuilding = layerId;
      const docs = await Vaccination.find(filter)
        .populate('chickBatch', 'batchNumber')
        .populate('growerBatch', 'batchNumber')
        .populate('layerBuilding', 'name')
        .populate('expense', 'amount')
        .sort({ administrationDate: -1 })
        .lean();

      const rows = docs.map((v) => ({
        vaccinationNumber: v.vaccinationNumber,
        vaccineName: v.vaccineName,
        administrationDate: v.administrationDate,
        nextDueDate: v.nextDueDate || null,
        target: v.layerBuilding?.name || v.growerBatch?.batchNumber || v.chickBatch?.batchNumber || '',
        quantity: v.quantity,
        unit: v.unit,
        expenseAmount: v.expense?.amount || 0,
      }));

      return {
        title: 'Vaccination Report',
        columns: [
          { key: 'vaccinationNumber', label: 'Vaccination #' },
          { key: 'vaccineName', label: 'Vaccine' },
          { key: 'administrationDate', label: 'Admin Date' },
          { key: 'nextDueDate', label: 'Next Due' },
          { key: 'target', label: 'Batch / Layer' },
          { key: 'quantity', label: 'Qty' },
          { key: 'expenseAmount', label: 'Expense' },
        ],
        summary: {
          recordsCount: rows.length,
          totalExpense: rows.reduce((s, r) => s + r.expenseAmount, 0),
        },
        rows,
      };
    }

    case 'expenses': {
      const filter = {
        ...buildDateRangeFilter(startDate, endDate, 'date'),
        domain: { $in: ['POULTRY', 'GENERAL'] },
      };
      if (layerId) filter.layerBuilding = layerId;
      const docs = await Expense.find(filter).sort({ date: -1 }).lean();
      const rows = docs.map((e) => ({
        expenseNumber: e.expenseNumber,
        date: e.date,
        category: e.category,
        amount: e.amount,
        description: e.description,
      }));
      return {
        title: 'Poultry Expenses Report',
        columns: [
          { key: 'expenseNumber', label: 'Expense #' },
          { key: 'date', label: 'Date' },
          { key: 'category', label: 'Category' },
          { key: 'amount', label: 'Amount' },
          { key: 'description', label: 'Description' },
        ],
        summary: {
          entriesCount: rows.length,
          totalExpenses: rows.reduce((s, r) => s + r.amount, 0),
        },
        rows,
      };
    }

    case 'batch-pnl': {
      const growerFilter = batchId ? { _id: batchId } : {};
      const growers = await GrowerBatch.find(growerFilter).populate('chickBatch', 'batchNumber').lean();

      const rows = [];
      for (const g of growers) {
        const [expensesAgg, prodAgg] = await Promise.all([
          Expense.aggregate([
            { $match: { $or: [{ growerBatch: g._id }, { chickBatch: g.chickBatch?._id }] } },
            { $group: { _id: null, totalCost: { $sum: '$amount' } } },
          ]),
          EggProduction.aggregate([
            { $match: { growerBatch: g._id, verificationStatus: VERIFICATION_STATUS.APPROVED } },
            { $group: { _id: null, totalSaleableEggs: { $sum: '$saleableCount' }, totalFeedKg: { $sum: '$feedSuppliedKg' } } },
          ]),
        ]);

        const directExpenses = expensesAgg[0]?.totalCost || 0;
        const totalSaleableEggs = prodAgg[0]?.totalSaleableEggs || 0;
        const totalFeedKg = prodAgg[0]?.totalFeedKg || 0;

        rows.push({
          growerBatch: g.batchNumber,
          originChickBatch: g.chickBatch?.batchNumber || '',
          initialBirds: g.initialQuantity,
          currentBirds: g.currentQuantity,
          approvedMortality: g.approvedMortality,
          totalSaleableEggs,
          totalFeedSuppliedKg: totalFeedKg,
          directExpenses,
          costPerEggRecorded: totalSaleableEggs > 0 ? Number((directExpenses / totalSaleableEggs).toFixed(4)) : 0,
        });
      }

      return {
        title: 'Batch-wise Cost & Productivity (P&L Basis) Report',
        columns: [
          { key: 'growerBatch', label: 'Grower Batch' },
          { key: 'originChickBatch', label: 'Chick Batch' },
          { key: 'initialBirds', label: 'Initial Birds' },
          { key: 'approvedMortality', label: 'Mortality' },
          { key: 'totalSaleableEggs', label: 'Saleable Eggs' },
          { key: 'totalFeedSuppliedKg', label: 'Feed (kg)' },
          { key: 'directExpenses', label: 'Direct Cost' },
          { key: 'costPerEggRecorded', label: 'Cost/Egg' },
        ],
        summary: {
          batchesCount: rows.length,
          totalDirectExpenses: rows.reduce((s, r) => s + r.directExpenses, 0),
          totalSaleableEggs: rows.reduce((s, r) => s + r.totalSaleableEggs, 0),
          note: 'Egg sales invoices are billed from pooled EggStock; direct batch costs and egg yield are tracked per batch.',
        },
        rows,
      };
    }

    default:
      throw new AppError(400, `Unsupported poultry reportType: ${reportType}`);
  }
};

const getFeedReport = async (query = {}) => {
  const reportType = query.reportType || 'stock-status';
  const { startDate, endDate, supplierId, layerId } = query;

  switch (reportType) {
    case 'feeder-usage': {
      const prodFilter = {
        ...buildDateRangeFilter(startDate, endDate, 'productionDate'),
        verificationStatus: VERIFICATION_STATUS.APPROVED,
      };
      if (layerId) prodFilter.layerBuilding = layerId;

      const entries = await EggProduction.find(prodFilter)
        .populate('layerBuilding', 'code name')
        .sort({ productionDate: -1 })
        .lean();

      const rows = entries
        .filter((e) => (e.feedSuppliedKg || 0) > 0)
        .map((e) => ({
          date: e.productionDate,
          entryNumber: e.entryNumber,
          layer: e.layerBuilding?.name || '',
          feedSuppliedKg: e.feedSuppliedKg,
        }));

      return {
        title: 'Feeder Usage Report',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'entryNumber', label: 'Entry #' },
          { key: 'layer', label: 'Layer' },
          { key: 'feedSuppliedKg', label: 'Feed Supplied (kg)' },
        ],
        summary: {
          entriesCount: rows.length,
          totalFeedSuppliedKg: rows.reduce((s, r) => s + r.feedSuppliedKg, 0),
        },
        rows,
      };
    }

    case 'supplier-details': {
      const suppliers = await Supplier.find(supplierId ? { _id: supplierId } : {}).sort({ name: 1 }).lean();
      const rows = suppliers.map((s) => ({
        supplierCode: s.supplierCode,
        name: s.name,
        contactNumber: s.contactNumber,
        gstNumber: s.gstNumber || '',
        status: s.status,
      }));
      return {
        title: 'Feed Supplier Details Report',
        columns: [
          { key: 'supplierCode', label: 'Code' },
          { key: 'name', label: 'Supplier' },
          { key: 'contactNumber', label: 'Contact' },
          { key: 'gstNumber', label: 'GST' },
          { key: 'status', label: 'Status' },
        ],
        summary: { totalSuppliers: rows.length },
        rows,
      };
    }

    case 'purchases':
    case 'pending-payments': {
      const filter = buildDateRangeFilter(startDate, endDate, 'purchaseDate');
      if (supplierId) filter.supplier = supplierId;
      if (reportType === 'pending-payments') {
        filter.status = PURCHASE_STATUS.FINALIZED;
        filter.pendingAmount = { $gt: 0 };
      }

      const docs = await Purchase.find(filter)
        .populate('supplier', 'supplierCode name')
        .sort({ purchaseDate: -1 })
        .lean();

      const rows = docs.map((p) => ({
        purchaseNumber: p.purchaseNumber,
        purchaseDate: p.purchaseDate,
        supplier: p.supplier?.name || '',
        status: p.status,
        qualityStatus: p.qualityStatus,
        originalAmount: p.originalAmount,
        rebateAmount: p.rebateAmount,
        finalPayableAmount: p.finalPayableAmount,
        paidAmount: p.paidAmount,
        pendingAmount: p.pendingAmount,
      }));

      return {
        title: reportType === 'pending-payments' ? 'Feed Pending Supplier Payments Report' : 'Feed Purchases Report',
        columns: [
          { key: 'purchaseNumber', label: 'Purchase #' },
          { key: 'purchaseDate', label: 'Date' },
          { key: 'supplier', label: 'Supplier' },
          { key: 'status', label: 'Status' },
          { key: 'originalAmount', label: 'Original' },
          { key: 'rebateAmount', label: 'Rebate' },
          { key: 'finalPayableAmount', label: 'Payable' },
          { key: 'paidAmount', label: 'Paid' },
          { key: 'pendingAmount', label: 'Pending' },
        ],
        summary: {
          purchasesCount: rows.length,
          totalPayable: rows.reduce((s, r) => s + r.finalPayableAmount, 0),
          totalPaid: rows.reduce((s, r) => s + r.paidAmount, 0),
          totalPending: rows.reduce((s, r) => s + r.pendingAmount, 0),
        },
        rows,
      };
    }

    case 'stock-status': {
      const [rawMaterials, finishedFeeds] = await Promise.all([
        RawMaterial.find().sort({ name: 1 }).lean(),
        FeedStock.find().sort({ feedName: 1 }).lean(),
      ]);

      const rows = [
        ...rawMaterials.map((r) => ({
          type: 'Raw Material',
          code: r.code,
          name: r.name,
          unit: r.unit,
          currentStock: r.currentStock,
          reorderLevel: r.reorderLevel,
        })),
        ...finishedFeeds.map((f) => ({
          type: 'Finished Feed',
          code: f.formulaCode || '-',
          name: f.feedName,
          unit: f.unit,
          currentStock: f.currentStockKg,
          reorderLevel: 0,
        })),
      ];

      return {
        title: 'Feed Stock Status Report',
        columns: [
          { key: 'type', label: 'Type' },
          { key: 'code', label: 'Code' },
          { key: 'name', label: 'Item' },
          { key: 'unit', label: 'Unit' },
          { key: 'currentStock', label: 'Current Stock' },
          { key: 'reorderLevel', label: 'Reorder Level' },
        ],
        summary: {
          rawMaterialsCount: rawMaterials.length,
          finishedFeedsCount: finishedFeeds.length,
        },
        rows,
      };
    }

    case 'daily-summary': {
      const filter = buildDateRangeFilter(startDate, endDate, 'productionDate');
      const docs = await FeedProduction.find(filter).sort({ productionDate: -1 }).lean();
      const rows = docs.map((d) => ({
        productionNumber: d.productionNumber,
        productionDate: d.productionDate,
        formulaName: d.formulaName,
        formulaVersion: d.formulaVersion,
        quantityTonnes: d.quantityTonnes,
        outputKg: d.outputKg,
      }));
      return {
        title: 'Feed Production Daily Summary Report',
        columns: [
          { key: 'productionNumber', label: 'Production #' },
          { key: 'productionDate', label: 'Date' },
          { key: 'formulaName', label: 'Formula' },
          { key: 'formulaVersion', label: 'Version' },
          { key: 'quantityTonnes', label: 'Tonnes' },
          { key: 'outputKg', label: 'Output (kg)' },
        ],
        summary: {
          batchesCount: rows.length,
          totalTonnes: rows.reduce((s, r) => s + r.quantityTonnes, 0),
          totalOutputKg: rows.reduce((s, r) => s + r.outputKg, 0),
        },
        rows,
      };
    }

    case 'ledger': {
      const filter = {
        domain: { $in: ['RAW_MATERIAL', 'MEDICINE', 'FINISHED_FEED'] },
        ...buildDateRangeFilter(startDate, endDate, 'date'),
      };
      const docs = await StockLedger.find(filter).populate('user', 'name').sort({ createdAt: -1 }).limit(500).lean();
      const rows = docs.map((l) => ({
        date: l.date,
        domain: l.domain,
        itemName: l.itemName,
        movementType: l.movementType,
        quantityAdded: l.quantityAdded,
        quantityDeducted: l.quantityDeducted,
        previousBalance: l.previousBalance,
        newBalance: l.newBalance,
        user: l.user?.name || '',
      }));
      return {
        title: 'Feed Stock Ledger Report',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'domain', label: 'Domain' },
          { key: 'itemName', label: 'Item' },
          { key: 'movementType', label: 'Movement' },
          { key: 'quantityAdded', label: 'Added' },
          { key: 'quantityDeducted', label: 'Deducted' },
          { key: 'newBalance', label: 'New Balance' },
          { key: 'user', label: 'User' },
        ],
        summary: { entriesCount: rows.length },
        rows,
      };
    }

    default:
      throw new AppError(400, `Unsupported feed reportType: ${reportType}`);
  }
};

module.exports = {
  getPoultryReport,
  getFeedReport,
};
