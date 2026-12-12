const { PAYMENT_STATUS } = require('../constants/enums');
const AppError = require('./AppError');

const calculateInvoiceFinancials = ({ quantity, rate, paidAmount = 0 }) => {
  const qty = Number(quantity);
  const unitRate = Number(rate);
  const paid = Number(paidAmount) || 0;

  if (!Number.isInteger(qty) || qty <= 0) {
    throw new AppError(400, 'Quantity must be a positive integer');
  }
  if (Number.isNaN(unitRate) || unitRate < 0) {
    throw new AppError(400, 'Rate must be a non-negative number');
  }

  const totalAmount = Number((qty * unitRate).toFixed(2));
  if (paid < 0 || paid > totalAmount) {
    throw new AppError(
      400,
      `Paid amount (${paid}) cannot be negative or exceed invoice total (${totalAmount})`
    );
  }

  const pendingAmount = Number((totalAmount - paid).toFixed(2));
  let paymentStatus = PAYMENT_STATUS.UNPAID;
  if (pendingAmount === 0) {
    paymentStatus = PAYMENT_STATUS.PAID;
  } else if (paid > 0) {
    paymentStatus = PAYMENT_STATUS.PARTIAL;
  }

  return {
    totalAmount,
    paidAmount: Number(paid.toFixed(2)),
    pendingAmount,
    paymentStatus,
  };
};

module.exports = {
  calculateInvoiceFinancials,
};
