const mongoose = require('mongoose');
const { env } = require('./env');

let transactionSupport = {
  checked: false,
  supported: false,
  topology: 'unknown',
};

const checkTransactionSupport = async () => {
  if (!mongoose.connection || mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    transactionSupport = { checked: false, supported: false, topology: 'disconnected' };
    return transactionSupport;
  }

  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    const isReplicaSet = Boolean(hello.setName);
    const isMongos = hello.msg === 'isdbgrid';
    transactionSupport = {
      checked: true,
      supported: isReplicaSet || isMongos,
      topology: isMongos ? 'mongos' : isReplicaSet ? `replicaSet:${hello.setName}` : 'standalone',
    };
  } catch (err) {
    transactionSupport = {
      checked: true,
      supported: false,
      topology: `error:${err.message}`,
    };
  }

  return transactionSupport;
};

const connectDB = async (uri = env.mongodbUri) => {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  await checkTransactionSupport();
  return conn;
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  transactionSupport = { checked: false, supported: false, topology: 'disconnected' };
};

const getTransactionSupport = () => ({ ...transactionSupport });

module.exports = {
  connectDB,
  disconnectDB,
  checkTransactionSupport,
  getTransactionSupport,
};
