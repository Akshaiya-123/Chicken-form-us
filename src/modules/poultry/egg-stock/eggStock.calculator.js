const { env } = require('../../../config/env');
const AppError = require('../../../utils/AppError');

/**
 * Centralized Egg Stock & Reverse Productivity Calculation Service
 *
 * Assumptions (configurable via EGGS_PER_TRAY; confirm category-level physical stock rules with client):
 * 1. Opening Stock for Day D equals Closing Stock of Day D-1.
 * 2. Theoretical Closing Stock = Opening Stock + Approved Production + Approved Returns - Approved Sales + Approved Adjustments.
 * 3. Reverse Egg Productivity Formula (Client Requirement):
 *      Production = Closing Stock + Today's Sales - Opening Stock
 *    When approved returns or manual stock adjustments occur on the same day, the reconciled formula is:
 *      Production = Closing Stock + Today's Sales - Opening Stock - Approved Returns - Adjustments
 *    (which reduces identically to Closing + Sales - Opening when returns = 0 and adjustments = 0).
 * 4. Rotten eggs are tracked in production logs for audit/quality metrics, while saleable egg stock tracks
 *    singleYolk, doubleYolk, and cracked eggs.
 */

const calculateTrayBreakdown = (eggCount, eggsPerTray = env.eggsPerTray) => {
  const safeCount = Math.max(0, Number(eggCount) || 0);
  const perTray = Math.max(1, Number(eggsPerTray) || 30);
  return {
    eggCount: safeCount,
    eggsPerTray: perTray,
    trayCount: Math.floor(safeCount / perTray),
    looseEggs: safeCount % perTray,
    exactTrays: Number((safeCount / perTray).toFixed(2)),
  };
};

const calculateClosingStock = ({
  openingStock = 0,
  eggProduction = 0,
  salesDeduction = 0,
  returnedEggs = 0,
  adjustments = 0,
}) => {
  const closing =
    Number(openingStock) +
    Number(eggProduction) +
    Number(returnedEggs) -
    Number(salesDeduction) +
    Number(adjustments);

  if (closing < 0) {
    throw new AppError(
      400,
      `Insufficient egg stock: operation would result in negative closing stock (${closing})`,
      { openingStock, eggProduction, salesDeduction, returnedEggs, adjustments },
      'INSUFFICIENT_EGG_STOCK'
    );
  }
  return closing;
};

const calculateReverseEggProductivity = ({
  openingStock,
  todaysSales,
  closingPhysicalStock,
  approvedReturns = 0,
  adjustments = 0,
}) => {
  const opening = Number(openingStock);
  const sales = Number(todaysSales);
  const closing = Number(closingPhysicalStock);
  const returns = Number(approvedReturns) || 0;
  const adj = Number(adjustments) || 0;

  if ([opening, sales, closing].some((n) => Number.isNaN(n) || n < 0)) {
    throw new AppError(400, 'Opening stock, sales, and closing physical stock must be non-negative numbers.');
  }

  const rawFormulaProduction = closing + sales - opening;
  const reconciledProduction = closing + sales - opening - returns - adj;

  return {
    openingStock: opening,
    todaysSales: sales,
    closingPhysicalStock: closing,
    approvedReturns: returns,
    adjustments: adj,
    calculatedProduction: reconciledProduction,
    baselineFormulaProduction: rawFormulaProduction,
    formula: "Production = Closing Stock + Today's Sales - Opening Stock",
    varianceFromReturnsAndAdjustments: returns + adj,
  };
};

module.exports = {
  calculateTrayBreakdown,
  calculateClosingStock,
  calculateReverseEggProductivity,
};
