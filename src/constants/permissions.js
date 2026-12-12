const ACTIONS = Object.freeze({
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  APPROVE: 'approve',
  REJECT: 'reject',
  VERIFY: 'verify',
  EXPORT: 'export',
});

const MODULES = Object.freeze({
  USERS: 'users',
  ROLES: 'roles',
  DASHBOARD: 'dashboard',
  CHICKS: 'poultry.chicks',
  GROWERS: 'poultry.growers',
  LAYERS: 'poultry.layers',
  BATCH_TRANSFERS: 'poultry.batchTransfers',
  EGG_PRODUCTION: 'poultry.eggProduction',
  EGG_STOCK: 'poultry.eggStock',
  STOCK_VERIFICATION: 'poultry.stockVerification',
  CUSTOMERS: 'poultry.customers',
  MANDALS: 'poultry.mandals',
  MANDAL_SALES: 'poultry.mandalSales',
  DIRECT_SALES: 'poultry.directSales',
  RECEIPTS: 'poultry.receipts',
  TRIPS: 'poultry.trips',
  DOCTORS: 'poultry.doctors',
  VACCINES: 'poultry.vaccines',
  EXPENSES: 'poultry.expenses',
  ATTENDANCE: 'poultry.attendance',
  FEED_SUPPLIERS: 'feed.suppliers',
  FEED_PRODUCTS: 'feed.products',
  FEED_MEDICINES: 'feed.medicines',
  FEED_PURCHASES: 'feed.purchases',
  FEED_WEIGHMENTS: 'feed.weighments',
  FEED_QUALITY: 'feed.qualityChecks',
  FEED_REJECTIONS: 'feed.rejections',
  FEED_RECEIPTS: 'feed.receipts',
  FEED_FORMULAS: 'feed.formulas',
  FEED_PRODUCTION: 'feed.production',
  FEED_STOCK: 'feed.stock',
  REPORTS: 'reports',
  AUDIT: 'audit',
});

const perm = (moduleName, action) => `${moduleName}:${action}`;

const ALL_PERMISSIONS = [];
for (const moduleKey of Object.values(MODULES)) {
  for (const actionKey of Object.values(ACTIONS)) {
    ALL_PERMISSIONS.push({
      key: perm(moduleKey, actionKey),
      module: moduleKey,
      action: actionKey,
      description: `${actionKey} access for ${moduleKey}`,
    });
  }
}

module.exports = {
  ACTIONS,
  MODULES,
  perm,
  ALL_PERMISSIONS,
};
