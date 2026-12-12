const { startServer } = require('./src/server');

startServer().catch((err) => {
  console.error('[BOOTSTRAP] Server startup failed:', err);
  process.exit(1);
});
