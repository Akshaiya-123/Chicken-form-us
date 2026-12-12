const app = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDB, disconnectDB, getTransactionSupport } = require('./config/db');
const { syncDefaultPermissionsAndRoles } = require('./modules/roles/roles.service');

const startServer = async () => {
  validateEnv();
  await connectDB();

  const txSupport = getTransactionSupport();
  console.log(
    `[DB] Connected to MongoDB (${txSupport.topology}, transactionsSupported=${txSupport.supported})`
  );
  if (!txSupport.supported) {
    console.warn(
      '[DB WARNING] MongoDB deployment does not support multi-document transactions. Inventory/financial transactional endpoints will return 503 until a Replica Set or mongos is configured.'
    );
  }

  await syncDefaultPermissionsAndRoles();
  console.log('[RBAC] Default permissions and roles verified');

  const server = app.listen(env.port, () => {
    console.log(`[SERVER] N.S.R Poultry Farms & Feeds API running on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`[SERVER] ${signal} received. Closing gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[SERVER] Failed to start:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
