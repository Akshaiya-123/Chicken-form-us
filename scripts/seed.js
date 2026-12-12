const bcrypt = require('bcryptjs');
const { env, validateEnv } = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const Role = require('../src/models/Role');
const User = require('../src/models/User');
const { syncDefaultPermissionsAndRoles } = require('../src/modules/roles/roles.service');
const ChickBatch = require('../src/modules/poultry/chicks/chickBatch.model');
const GrowerBatch = require('../src/modules/poultry/growers/growerBatch.model');
const LayerBuilding = require('../src/modules/poultry/layers/layerBuilding.model');
const Customer = require('../src/modules/poultry/customers/customer.model');
const Mandal = require('../src/modules/poultry/mandals/mandal.model');
const Supplier = require('../src/modules/feed/suppliers/supplier.model');
const RawMaterial = require('../src/modules/feed/products/rawMaterial.model');
const FeedFormula = require('../src/modules/feed/formulas/feedFormula.model');

const runSeed = async () => {
  if (env.nodeEnv === 'production') {
    throw new Error('Development seed script must NEVER be executed in production!');
  }

  validateEnv();
  await connectDB();
  await syncDefaultPermissionsAndRoles();

  const roles = await Role.find().lean();
  const roleBySlug = new Map(roles.map((r) => [r.slug, r._id]));

  const devPassword = process.env.DEV_SEED_PASSWORD || 'NsrDev@2026!';
  const passwordHash = await bcrypt.hash(devPassword, 10);

  const devUsers = [
    { name: 'Super Admin', email: 'superadmin@nsrpoultry.local', roleSlug: 'super-admin' },
    { name: 'Farm Supervisor', email: 'supervisor@nsrpoultry.local', roleSlug: 'farm-supervisor' },
    { name: 'Stock Verifier', email: 'verifier@nsrpoultry.local', roleSlug: 'stock-verifier' },
    { name: 'Feed Manager', email: 'feedmanager@nsrpoultry.local', roleSlug: 'feed-manager' },
    { name: 'Sales Manager', email: 'sales@nsrpoultry.local', roleSlug: 'sales-manager' },
    { name: 'Accountant', email: 'accountant@nsrpoultry.local', roleSlug: 'accountant' },
  ];

  let adminUser = null;
  for (const u of devUsers) {
    const roleId = roleBySlug.get(u.roleSlug);
    if (!roleId) continue;

    const existing = await User.findOne({ email: u.email });
    if (!existing) {
      const created = await User.create({
        name: u.name,
        email: u.email,
        passwordHash,
        role: roleId,
        isActive: true,
      });
      if (u.roleSlug === 'super-admin') adminUser = created;
    } else if (u.roleSlug === 'super-admin') {
      adminUser = existing;
    }
  }

  const actorId = adminUser._id;

  const layer1 = await LayerBuilding.findOneAndUpdate(
    { code: 'LAYER-1' },
    {
      $setOnInsert: {
        code: 'LAYER-1',
        name: 'Layer 1',
        capacity: 5000,
        currentChickenCount: 0,
        status: 'Active',
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await LayerBuilding.findOneAndUpdate(
    { code: 'LAYER-2' },
    {
      $setOnInsert: {
        code: 'LAYER-2',
        name: 'Layer 2',
        capacity: 5000,
        currentChickenCount: 0,
        status: 'Active',
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const chickBatch = await ChickBatch.findOneAndUpdate(
    { batchNumber: 'CHICK-001' },
    {
      $setOnInsert: {
        batchNumber: 'CHICK-001',
        supplier: 'Sri Sai Hatcheries',
        breed: 'BV-300',
        purchaseDate: new Date('2026-10-01T00:00:00.000Z'),
        initialQuantity: 2000,
        approvedMortality: 0,
        transferredQuantity: 1000,
        currentQuantity: 1000,
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await GrowerBatch.findOneAndUpdate(
    { batchNumber: 'B001' },
    {
      $setOnInsert: {
        batchNumber: 'B001',
        chickBatch: chickBatch._id,
        transferDate: new Date('2026-11-01T00:00:00.000Z'),
        initialQuantity: 1000,
        henCount: 950,
        cockCount: 50,
        currentQuantity: 1000,
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const mandalCustomer = await Customer.findOneAndUpdate(
    { customerCode: 'CUST-00001' },
    {
      $setOnInsert: {
        customerCode: 'CUST-00001',
        name: 'Annapurna Mandal Traders',
        contactNumber: '9876543210',
        customerType: 'Mandal',
        address: 'Main Road, Karimnagar',
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await Customer.findOneAndUpdate(
    { customerCode: 'CUST-00002' },
    {
      $setOnInsert: {
        customerCode: 'CUST-00002',
        name: 'Lakshmi Direct Egg Mart',
        contactNumber: '9876500001',
        customerType: 'Direct',
        address: 'Market Yard, Warangal',
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await Mandal.findOneAndUpdate(
    { code: 'MND-KRM' },
    {
      $setOnInsert: {
        code: 'MND-KRM',
        name: 'Karimnagar Mandal',
        district: 'Karimnagar',
        state: 'Telangana',
        customers: [mandalCustomer._id],
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const supplier = await Supplier.findOneAndUpdate(
    { supplierCode: 'SUP-00001' },
    {
      $setOnInsert: {
        supplierCode: 'SUP-00001',
        name: 'Kaveri Agro Grains',
        contactNumber: '9988776655',
        address: 'Guntur Agro Hub',
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const maize = await RawMaterial.findOneAndUpdate(
    { code: 'RM-MAIZE' },
    {
      $setOnInsert: {
        code: 'RM-MAIZE',
        name: 'Maize',
        category: 'Grain',
        suppliers: [supplier._id],
        unit: 'kg',
        currentStock: 5000,
        reorderLevel: 500,
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const soybean = await RawMaterial.findOneAndUpdate(
    { code: 'RM-SOYA' },
    {
      $setOnInsert: {
        code: 'RM-SOYA',
        name: 'Soybean Meal',
        category: 'Protein',
        suppliers: [supplier._id],
        unit: 'kg',
        currentStock: 3000,
        reorderLevel: 300,
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const minerals = await RawMaterial.findOneAndUpdate(
    { code: 'RM-MIN' },
    {
      $setOnInsert: {
        code: 'RM-MIN',
        name: 'Minerals & Shell Grit',
        category: 'Supplement',
        suppliers: [supplier._id],
        unit: 'kg',
        currentStock: 2000,
        reorderLevel: 200,
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  await FeedFormula.findOneAndUpdate(
    { formulaCode: 'FFM-LAYER', versionNumber: 1 },
    {
      $setOnInsert: {
        formulaCode: 'FFM-LAYER',
        formulaName: 'Layer Mash Standard',
        effectiveDate: new Date('2026-11-01T00:00:00.000Z'),
        versionNumber: 1,
        ingredients: [
          { rawMaterial: maize._id, quantityKgPerTonne: 500 },
          { rawMaterial: soybean._id, quantityKgPerTonne: 300 },
          { rawMaterial: minerals._id, quantityKgPerTonne: 200 },
        ],
        formulaTotalKg: 1000,
        isLatest: true,
        status: 'Active',
        createdBy: actorId,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  console.log('[SEED] Development data seeded successfully.');
  console.log(`[SEED] Sample accounts created with password: ${devPassword}`);
  console.log(`[SEED] Sample Layer ID: ${layer1._id}`);
  await disconnectDB();
};

runSeed().catch(async (err) => {
  console.error('[SEED] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
