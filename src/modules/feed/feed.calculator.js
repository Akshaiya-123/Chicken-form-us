const AppError = require('../../utils/AppError');

const calculateNetWeight = ({ grossWeight, bagDeduction = 0 }) => {
  const gross = Number(grossWeight);
  const bag = Number(bagDeduction) || 0;

  if (Number.isNaN(gross) || gross <= 0) {
    throw new AppError(400, 'Gross weight must be greater than 0');
  }
  if (Number.isNaN(bag) || bag < 0) {
    throw new AppError(400, 'Bag deduction cannot be negative');
  }

  const netWeight = Number((gross - bag).toFixed(3));
  if (netWeight <= 0) {
    throw new AppError(400, `Net weight (${netWeight}) must be greater than 0 (grossWeight - bagDeduction)`);
  }

  return {
    grossWeight: gross,
    bagDeduction: bag,
    netWeight,
  };
};

const calculatePurchaseAmounts = (items = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError(400, 'Purchase must contain at least one item');
  }

  let originalAmount = 0;
  const computedItems = items.map((item, idx) => {
    const qty = Number(item.quantity);
    const rate = Number(item.rate);
    if (Number.isNaN(qty) || qty <= 0) {
      throw new AppError(400, `Item #${idx + 1}: quantity must be greater than 0`);
    }
    if (Number.isNaN(rate) || rate < 0) {
      throw new AppError(400, `Item #${idx + 1}: rate cannot be negative`);
    }
    const amount = Number((qty * rate).toFixed(2));
    originalAmount += amount;
    return {
      ...item,
      quantity: qty,
      rate,
      amount,
    };
  });

  return {
    items: computedItems,
    originalAmount: Number(originalAmount.toFixed(2)),
  };
};

const calculateRebatePayable = ({ originalAmount, negotiatedRebate }) => {
  const orig = Number(originalAmount);
  const rebate = Number(negotiatedRebate);

  if (Number.isNaN(orig) || orig < 0) {
    throw new AppError(400, 'Original purchase amount must be non-negative');
  }
  if (Number.isNaN(rebate) || rebate < 0 || rebate > orig) {
    throw new AppError(
      400,
      `Negotiated rebate (${rebate}) must be between 0 and original purchase amount (${orig})`
    );
  }

  const finalPayableAmount = Number((orig - rebate).toFixed(2));
  return {
    originalAmount: orig,
    negotiatedRebate: rebate,
    finalPayableAmount,
  };
};

const validateFormulaIngredients = (ingredients = [], expectedTotalKgPerTonne = 1000) => {
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    throw new AppError(400, 'Formula must contain at least one raw material');
  }

  const seenMaterials = new Set();
  let totalKg = 0;

  for (let i = 0; i < ingredients.length; i += 1) {
    const ing = ingredients[i];
    const matId = String(ing.rawMaterial);
    if (seenMaterials.has(matId)) {
      throw new AppError(400, 'Duplicate raw material found in formula ingredients');
    }
    seenMaterials.add(matId);

    const qty = Number(ing.quantityKgPerTonne);
    if (Number.isNaN(qty) || qty <= 0) {
      throw new AppError(400, `Ingredient #${i + 1}: quantityKgPerTonne must be greater than 0`);
    }
    totalKg += qty;
  }

  const roundedTotal = Number(totalKg.toFixed(3));
  if (Math.abs(roundedTotal - expectedTotalKgPerTonne) > 0.001) {
    throw new AppError(
      400,
      `Formula total must equal ${expectedTotalKgPerTonne} kg per tonne. Calculated total: ${roundedTotal} kg`,
      { expectedTotalKgPerTonne, calculatedTotal: roundedTotal },
      'INVALID_FORMULA_TOTAL'
    );
  }

  return roundedTotal;
};

const calculateProductionRequirements = ({ ingredients = [], quantityTonnes }) => {
  const tonnes = Number(quantityTonnes);
  if (Number.isNaN(tonnes) || tonnes <= 0) {
    throw new AppError(400, 'Production quantity in tonnes must be greater than 0');
  }

  const outputKg = Number((tonnes * 1000).toFixed(3));
  const requirements = ingredients.map((ing) => ({
    rawMaterial: ing.rawMaterial,
    quantityKgPerTonne: Number(ing.quantityKgPerTonne),
    requiredKg: Number((Number(ing.quantityKgPerTonne) * tonnes).toFixed(3)),
  }));

  return {
    quantityTonnes: tonnes,
    outputKg,
    requirements,
  };
};

module.exports = {
  calculateNetWeight,
  calculatePurchaseAmounts,
  calculateRebatePayable,
  validateFormulaIngredients,
  calculateProductionRequirements,
};
