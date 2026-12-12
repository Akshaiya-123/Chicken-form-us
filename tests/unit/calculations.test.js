const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { calculateChickBalance } = require('../../src/modules/poultry/chicks/chicks.service');
const { calculateGrowerSurvival } = require('../../src/modules/poultry/growers/growers.service');
const { prepareBatchSplits } = require('../../src/modules/poultry/batch-transfers/batchTransfers.service');
const {
  calculateTrayBreakdown,
  calculateClosingStock,
  calculateReverseEggProductivity,
} = require('../../src/modules/poultry/egg-stock/eggStock.calculator');
const { calculateInvoiceFinancials } = require('../../src/utils/salesCalculator');
const {
  calculateNetWeight,
  calculatePurchaseAmounts,
  calculateRebatePayable,
  validateFormulaIngredients,
  calculateProductionRequirements,
} = require('../../src/modules/feed/feed.calculator');
const { VERIFICATION_STATUS } = require('../../src/constants/enums');

describe('Poultry & Feed Calculation Services (Unit Tests)', () => {
  it('1. Chick balance uses only approved mortality and transfers', () => {
    const balance = calculateChickBalance({
      initialQuantity: 1000,
      transferredQuantity: 300,
      mortalityEntries: [
        { count: 25, status: VERIFICATION_STATUS.APPROVED },
        { count: 15, status: VERIFICATION_STATUS.PENDING },
        { count: 10, status: VERIFICATION_STATUS.REJECTED },
      ],
    });

    assert.equal(balance.initialQuantity, 1000);
    assert.equal(balance.approvedMortality, 25);
    assert.equal(balance.pendingMortality, 15);
    assert.equal(balance.transferredQuantity, 300);
    assert.equal(balance.remainingQuantity, 675);
  });

  it('2. Grower survival calculation computes survival count and rate', () => {
    const survival = calculateGrowerSurvival({
      initialQuantity: 1000,
      approvedMortality: 50,
      transferredToLayerQuantity: 400,
      currentQuantity: 550,
    });

    assert.equal(survival.survivalCount, 950);
    assert.equal(survival.survivalRatePercent, 95);
    assert.equal(survival.currentAvailableQuantity, 550);
  });

  it('3. Batch split preparation generates unique sub-batch codes and rejects overflow', () => {
    const prepared = prepareBatchSplits({
      parentBatchNumber: 'B001',
      availableQuantity: 1000,
      splits: [
        { targetLayerBuildingId: 'layer1', quantity: 500 },
        { targetLayerBuildingId: 'layer2', quantity: 500 },
      ],
    });

    assert.equal(prepared.totalTransferred, 1000);
    assert.equal(prepared.preparedSplits[0].subBatchCode, 'B001-A');
    assert.equal(prepared.preparedSplits[1].subBatchCode, 'B001-B');

    assert.throws(
      () =>
        prepareBatchSplits({
          parentBatchNumber: 'B001',
          availableQuantity: 900,
          splits: [
            { targetLayerBuildingId: 'layer1', quantity: 500 },
            { targetLayerBuildingId: 'layer2', quantity: 500 },
          ],
        }),
      /exceeds available grower batch quantity/
    );
  });

  it('4. Egg stock closing calculation, tray breakdown, and negative stock guard', () => {
    const closing = calculateClosingStock({
      openingStock: 5000,
      eggProduction: 1200,
      salesDeduction: 2000,
      returnedEggs: 100,
      adjustments: 0,
    });
    assert.equal(closing, 4300);

    const trays = calculateTrayBreakdown(4300, 30);
    assert.equal(trays.trayCount, 143);
    assert.equal(trays.looseEggs, 10);

    assert.throws(
      () =>
        calculateClosingStock({
          openingStock: 100,
          eggProduction: 0,
          salesDeduction: 200,
        }),
      /negative closing stock/
    );
  });

  it('5. Reverse egg productivity calculation matches client formula (4000 + 2000 - 5000 = 1000)', () => {
    const res = calculateReverseEggProductivity({
      openingStock: 5000,
      todaysSales: 2000,
      closingPhysicalStock: 4000,
    });

    assert.equal(res.calculatedProduction, 1000);
    assert.equal(res.baselineFormulaProduction, 1000);
  });

  it('6. Server-side sales invoice calculations enforce totals and payment status', () => {
    const unpaid = calculateInvoiceFinancials({ quantity: 500, rate: 5.5, paidAmount: 0 });
    assert.equal(unpaid.totalAmount, 2750);
    assert.equal(unpaid.pendingAmount, 2750);
    assert.equal(unpaid.paymentStatus, 'Unpaid');

    const partial = calculateInvoiceFinancials({ quantity: 500, rate: 5.5, paidAmount: 1000 });
    assert.equal(partial.pendingAmount, 1750);
    assert.equal(partial.paymentStatus, 'Partial');

    const paid = calculateInvoiceFinancials({ quantity: 500, rate: 5.5, paidAmount: 2750 });
    assert.equal(paid.pendingAmount, 0);
    assert.equal(paid.paymentStatus, 'Paid');

    assert.throws(
      () => calculateInvoiceFinancials({ quantity: 10, rate: 5, paidAmount: 60 }),
      /exceed invoice total/
    );
  });

  it('7. Weighment Net Weight = Gross Weight - Bag Deduction', () => {
    const w = calculateNetWeight({ grossWeight: 10500, bagDeduction: 250 });
    assert.equal(w.netWeight, 10250);

    assert.throws(() => calculateNetWeight({ grossWeight: 100, bagDeduction: 120 }), /must be greater than 0/);
  });

  it('8. Purchase amounts & negotiated rebate calculations', () => {
    const p = calculatePurchaseAmounts([
      { rawMaterial: 'm1', quantity: 1000, rate: 24.5 },
      { rawMaterial: 'm2', quantity: 500, rate: 40 },
    ]);
    assert.equal(p.originalAmount, 44500);

    const rebate = calculateRebatePayable({ originalAmount: 44500, negotiatedRebate: 4500 });
    assert.equal(rebate.finalPayableAmount, 40000);

    assert.throws(
      () => calculateRebatePayable({ originalAmount: 1000, negotiatedRebate: 1200 }),
      /must be between 0 and original/
    );
  });

  it('9. Feed formula validation requires exact 1,000 kg per tonne & production calculation scales correctly', () => {
    const total = validateFormulaIngredients(
      [
        { rawMaterial: 'maize', quantityKgPerTonne: 500 },
        { rawMaterial: 'soybean', quantityKgPerTonne: 300 },
        { rawMaterial: 'minerals', quantityKgPerTonne: 200 },
      ],
      1000
    );
    assert.equal(total, 1000);

    assert.throws(
      () =>
        validateFormulaIngredients(
          [
            { rawMaterial: 'maize', quantityKgPerTonne: 500 },
            { rawMaterial: 'soybean', quantityKgPerTonne: 300 },
          ],
          1000
        ),
      /must equal 1000 kg/
    );

    const req = calculateProductionRequirements({
      ingredients: [
        { rawMaterial: 'maize', quantityKgPerTonne: 500 },
        { rawMaterial: 'soybean', quantityKgPerTonne: 300 },
        { rawMaterial: 'minerals', quantityKgPerTonne: 200 },
      ],
      quantityTonnes: 2.5,
    });
    assert.equal(req.outputKg, 2500);
    assert.equal(req.requirements[0].requiredKg, 1250);
    assert.equal(req.requirements[1].requiredKg, 750);
    assert.equal(req.requirements[2].requiredKg, 500);
  });
});
