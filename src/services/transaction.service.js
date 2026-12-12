const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const { getTransactionSupport, checkTransactionSupport } = require('../config/db');

const runInTransaction = async (workFn, existingSession = null) => {
  if (existingSession) {
    return workFn(existingSession);
  }

  let support = getTransactionSupport();
  if (!support.checked) {
    support = await checkTransactionSupport();
  }

  if (!support.supported) {
    throw new AppError(
      503,
      `Multi-document ACID transactions are required for this operation, but MongoDB topology "${support.topology}" does not support transactions. Configure a Replica Set or mongos.`,
      { topology: support.topology },
      'TRANSACTIONS_UNSUPPORTED'
    );
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

module.exports = {
  runInTransaction,
};
