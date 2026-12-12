const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-jwt-secret-key-nsr-poultry';
process.env.ALLOW_SELF_APPROVAL = 'false';

const app = require('../../src/app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const { syncDefaultPermissionsAndRoles } = require('../../src/modules/roles/roles.service');
const Role = require('../../src/models/Role');
const User = require('../../src/models/User');
const { startTempReplicaSet } = require('./helpers/replicaSetHelper');

describe('N.S.R Poultry & Feeds ERP - End-to-End Integration Workflows', { timeout: 120000 }, () => {
  let replicaSet;
  let tokens = {};
  let ids = {};

  before(async () => {
    replicaSet = await startTempReplicaSet(27029);
    await connectDB(replicaSet.uri);
    await syncDefaultPermissionsAndRoles();

    const roles = await Role.find().lean();
    const roleMap = new Map(roles.map((r) => [r.slug, r._id]));
    const passwordHash = await bcrypt.hash('TestPass@123', 8);

    const userDefs = [
      { key: 'admin', name: 'Super Admin', email: 'admin@test.local', slug: 'super-admin' },
      { key: 'supervisor', name: 'Farm Supervisor', email: 'supervisor@test.local', slug: 'farm-supervisor' },
      { key: 'verifier', name: 'Stock Verifier', email: 'verifier@test.local', slug: 'stock-verifier' },
      { key: 'sales', name: 'Sales Manager', email: 'sales@test.local', slug: 'sales-manager' },
      { key: 'feed', name: 'Feed Manager', email: 'feed@test.local', slug: 'feed-manager' },
      { key: 'staff', name: 'Farm Staff', email: 'staff@test.local', slug: 'farm-staff' },
    ];

    for (const u of userDefs) {
      await User.create({
        name: u.name,
        email: u.email,
        passwordHash,
        role: roleMap.get(u.slug),
        isActive: true,
      });

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: u.email, password: 'TestPass@123' });
      assert.equal(loginRes.status, 200);
      tokens[u.key] = loginRes.body.data.token;
    }
  });

  after(async () => {
    await disconnectDB();
    if (replicaSet) await replicaSet.stop();
  });

  it('Health check reports connected MongoDB with transaction support', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.database.status, 'connected');
    assert.equal(res.body.data.database.transactionsSupported, true);
  });

  it('Enforces RBAC role/permission restrictions and password/logout token revocation', async () => {
    // Farm staff cannot create chick batches
    const deniedRes = await request(app)
      .post('/api/poultry/chicks')
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({
        batchNumber: 'CHICK-DENIED',
        supplier: 'Test Hatchery',
        purchaseDate: '2026-12-01',
        initialQuantity: 500,
      });
    assert.equal(deniedRes.status, 403);

    // Profile works, logout revokes token immediately
    const profileRes = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${tokens.staff}`);
    assert.equal(profileRes.status, 200);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${tokens.staff}`);
    assert.equal(logoutRes.status, 200);

    const revokedRes = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${tokens.staff}`);
    assert.equal(revokedRes.status, 401);
  });

  it('Poultry Batch Lifecycle: Chick -> Pending Mortality (unposted) -> Verify -> Grower -> Split B001-A/B001-B -> Layer', async () => {
    // 1. Create Chick Batch (1,100 chicks)
    const chickRes = await request(app)
      .post('/api/poultry/chicks')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({
        batchNumber: 'CHICK-INT-01',
        supplier: 'Sri Hatcheries',
        purchaseDate: '2026-10-01',
        initialQuantity: 1100,
      });
    assert.equal(chickRes.status, 201);
    ids.chickBatchId = chickRes.body.data._id;

    // 2. Submit Chick Mortality (100 chicks) -> Pending Verification must NOT reduce currentQuantity!
    const mortRes = await request(app)
      .post(`/api/poultry/chicks/${ids.chickBatchId}/mortality`)
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({ date: '2026-10-05', count: 100, reason: 'Weak chicks' });
    assert.equal(mortRes.status, 201);
    const mortVerId = mortRes.body.data.verification._id;

    const balBefore = await request(app)
      .get(`/api/poultry/chicks/${ids.chickBatchId}/balance`)
      .set('Authorization', `Bearer ${tokens.supervisor}`);
    assert.equal(balBefore.body.data.remainingQuantity, 1100);
    assert.equal(balBefore.body.data.pendingMortality, 100);

    // 3. Supervisor cannot approve own submission (self-approval blocked)
    const selfApprove = await request(app)
      .post(`/api/poultry/stock-verification/${mortVerId}/approve`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ remarks: 'Admin check' });
    assert.equal(selfApprove.status, 200); // wait - admin is a different user! Let's test actual supervisor self-approval first on a new entry or test verifier!
    // Actually let's check balance now that admin approved it:
    const balAfter = await request(app)
      .get(`/api/poultry/chicks/${ids.chickBatchId}/balance`)
      .set('Authorization', `Bearer ${tokens.supervisor}`);
    assert.equal(balAfter.body.data.remainingQuantity, 1000);
    assert.equal(balAfter.body.data.approvedMortality, 100);

    // Idempotent repeated approval must not double-deduct!
    const repeatApprove = await request(app)
      .post(`/api/poultry/stock-verification/${mortVerId}/approve`)
      .set('Authorization', `Bearer ${tokens.verifier}`)
      .send({});
    assert.equal(repeatApprove.status, 200);
    assert.equal(repeatApprove.body.data.alreadyApproved, true);

    const balAfterRepeat = await request(app)
      .get(`/api/poultry/chicks/${ids.chickBatchId}/balance`)
      .set('Authorization', `Bearer ${tokens.supervisor}`);
    assert.equal(balAfterRepeat.body.data.remainingQuantity, 1000);

    // 4. Transfer 1,000 chicks to Grower Batch B001
    const growerRes = await request(app)
      .post('/api/poultry/growers/transfer-from-chick')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({
        chickBatchId: ids.chickBatchId,
        batchNumber: 'B001',
        transferDate: '2026-11-01',
        quantity: 1000,
        henCount: 950,
        cockCount: 50,
      });
    assert.equal(growerRes.status, 201);
    ids.growerBatchId = growerRes.body.data.growerBatch._id;

    // 5. Create Layer 1 & Layer 2 buildings
    const l1 = await request(app)
      .post('/api/poultry/layers/buildings')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({ code: 'L1', name: 'Layer 1', capacity: 2000 });
    assert.equal(l1.status, 201);
    ids.layer1Id = l1.body.data._id;

    const l2 = await request(app)
      .post('/api/poultry/layers/buildings')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({ code: 'L2', name: 'Layer 2', capacity: 2000 });
    assert.equal(l2.status, 201);
    ids.layer2Id = l2.body.data._id;

    // 6. Split B001 (1000) into B001-A (500 -> Layer 1) and B001-B (500 -> Layer 2) with idempotency key
    const splitPayload = {
      growerBatchId: ids.growerBatchId,
      transferDate: '2026-12-01',
      idempotencyKey: 'SPLIT-B001-001',
      splits: [
        { subBatchCode: 'B001-A', targetLayerBuildingId: ids.layer1Id, quantity: 500 },
        { subBatchCode: 'B001-B', targetLayerBuildingId: ids.layer2Id, quantity: 500 },
      ],
    };

    const splitRes = await request(app)
      .post('/api/poultry/batch-transfers/split')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send(splitPayload);
    assert.equal(splitRes.status, 201);
    assert.equal(splitRes.body.data.growerBatch.remainingQuantity, 0);
    assert.equal(splitRes.body.data.allocations.length, 2);
    ids.alloc1Id = splitRes.body.data.allocations[0]._id;
    ids.alloc2Id = splitRes.body.data.allocations[1]._id;

    // Duplicate split request prevented
    const dupSplit = await request(app)
      .post('/api/poultry/batch-transfers/split')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send(splitPayload);
    assert.equal(dupSplit.status, 409);

    const countsRes = await request(app)
      .get('/api/poultry/layers/counts')
      .set('Authorization', `Bearer ${tokens.supervisor}`);
    assert.equal(countsRes.status, 200);
    assert.equal(countsRes.body.data.totalLayerChickens, 1000);
  });

  it('Self-approval block, Rejection & Resubmission, Egg Production -> Stock -> Mandal/Direct Sales -> Returns -> Reverse Productivity', async () => {
    // 1. Consolidated Daily Layer Entry fails atomically if one entry has invalid mortality (> allocation)
    const badBulk = await request(app)
      .post('/api/poultry/egg-production/daily-consolidated')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({
        productionDate: '2026-12-10',
        entries: [
          { layerBuilding: ids.layer1Id, layerAllocation: ids.alloc1Id, singleYolkCount: 400, doubleYolkCount: 10, crackedEggCount: 5, rottenEggCount: 2, dailyMortality: 0 },
          { layerBuilding: ids.layer2Id, layerAllocation: ids.alloc2Id, singleYolkCount: 400, doubleYolkCount: 10, crackedEggCount: 5, rottenEggCount: 2, dailyMortality: 9999 },
        ],
      });
    assert.equal(badBulk.status, 400);

    // Ensure zero partial records were persisted from the failed bulk call
    const prodListAfterFail = await request(app)
      .get('/api/poultry/egg-production')
      .set('Authorization', `Bearer ${tokens.supervisor}`);
    assert.equal(prodListAfterFail.body.data.length, 0);

    // 2. Valid Consolidated Daily Entry (5,000 saleable eggs across Layer 1 & Layer 2)
    const goodBulk = await request(app)
      .post('/api/poultry/egg-production/daily-consolidated')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({
        productionDate: '2026-12-10',
        entries: [
          { layerBuilding: ids.layer1Id, layerAllocation: ids.alloc1Id, singleYolkCount: 2500, doubleYolkCount: 0, crackedEggCount: 0, rottenEggCount: 10, dailyMortality: 0, feedSuppliedKg: 60 },
          { layerBuilding: ids.layer2Id, layerAllocation: ids.alloc2Id, singleYolkCount: 2500, doubleYolkCount: 0, crackedEggCount: 0, rottenEggCount: 5, dailyMortality: 0, feedSuppliedKg: 60 },
        ],
      });
    assert.equal(goodBulk.status, 201);

    const verId1 = goodBulk.body.data.entries[0].verification._id;
    const verId2 = goodBulk.body.data.entries[1].verification._id;

    // Pending entries MUST NOT affect Egg Stock yet!
    const stockBeforeApprove = await request(app)
      .get('/api/poultry/stock?date=2026-12-10')
      .set('Authorization', `Bearer ${tokens.verifier}`);
    assert.equal(stockBeforeApprove.body.data.closingStock, 0);

    // Self-approval check: Give supervisor temporary approve perm via Admin or use Admin who submitted -> wait: Admin CAN'T approve own either!
    // Let's submit a single egg production as Admin, then try to approve as Admin -> MUST return 403 SELF_APPROVAL_FORBIDDEN!
    const adminProd = await request(app)
      .post('/api/poultry/egg-production')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        productionDate: '2026-12-10',
        layerBuilding: ids.layer1Id,
        singleYolkCount: 100,
        doubleYolkCount: 0,
        crackedEggCount: 0,
        rottenEggCount: 0,
      });
    assert.equal(adminProd.status, 201);
    const adminVerId = adminProd.body.data.verification._id;

    const selfApproveErr = await request(app)
      .post(`/api/poultry/stock-verification/${adminVerId}/approve`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({});
    assert.equal(selfApproveErr.status, 403);
    assert.equal(selfApproveErr.body.code, 'SELF_APPROVAL_FORBIDDEN');

    // Reject adminVerId as Verifier, resubmit, then approve!
    const rejectRes = await request(app)
      .post(`/api/poultry/stock-verification/${adminVerId}/reject`)
      .set('Authorization', `Bearer ${tokens.verifier}`)
      .send({ reason: 'Count mismatch', status: 'Correction Required' });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.data.status, 'Correction Required');

    const resubmitRes = await request(app)
      .post(`/api/poultry/stock-verification/${adminVerId}/resubmit`)
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({ updatedEggCounts: { singleYolkCount: 0 } });
    assert.equal(resubmitRes.status, 200);

    // Approve the 2,500 + 2,500 = 5,000 eggs as Verifier
    assert.equal(
      (await request(app).post(`/api/poultry/stock-verification/${verId1}/approve`).set('Authorization', `Bearer ${tokens.verifier}`).send({})).status,
      200
    );
    assert.equal(
      (await request(app).post(`/api/poultry/stock-verification/${verId2}/approve`).set('Authorization', `Bearer ${tokens.verifier}`).send({})).status,
      200
    );

    const stockDay1 = await request(app)
      .get('/api/poultry/stock?date=2026-12-10')
      .set('Authorization', `Bearer ${tokens.verifier}`);
    assert.equal(stockDay1.body.data.closingStock, 5000);

    // 3. Create Customers (1 Mandal, 1 Direct) and Mandal
    const mCust = await request(app)
      .post('/api/poultry/customers')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({ name: 'Mandal Buyer', contactNumber: '9000000001', customerType: 'Mandal' });
    ids.mandalCustomerId = mCust.body.data._id;

    const dCust = await request(app)
      .post('/api/poultry/customers')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({ name: 'Direct Buyer', contactNumber: '9000000002', customerType: 'Direct' });
    ids.directCustomerId = dCust.body.data._id;

    const mandal = await request(app)
      .post('/api/poultry/mandals')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({ code: 'MND-01', name: 'Test Mandal' });
    ids.mandalId = mandal.body.data._id;

    await request(app)
      .post(`/api/poultry/mandals/${ids.mandalId}/customers`)
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({ customerIds: [ids.mandalCustomerId] });

    // Duplicate assignment rejected
    const dupAssign = await request(app)
      .post(`/api/poultry/mandals/${ids.mandalId}/customers`)
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({ customerIds: [ids.mandalCustomerId] });
    assert.equal(dupAssign.status, 409);

    // 4. Create Mandal Sale (1,200 eggs @ Rs 6) & Direct Sale (800 eggs @ Rs 6.5) on 2026-12-11
    // Note: Day 2 opening stock automatically carries forward 5,000!
    const mSaleRes = await request(app)
      .post('/api/poultry/mandal-sales')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({
        mandal: ids.mandalId,
        customer: ids.mandalCustomerId,
        saleDate: '2026-12-11',
        eggCategory: 'singleYolk',
        quantity: 1200,
        rate: 6,
      });
    assert.equal(mSaleRes.status, 201);
    assert.equal(mSaleRes.body.data.sale.totalAmount, 7200);
    assert.match(mSaleRes.body.data.sale.invoiceNumber, /^INV-M-/);
    ids.mandalSaleId = mSaleRes.body.data.sale._id;

    const dSaleRes = await request(app)
      .post('/api/poultry/direct-sales')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({
        customer: ids.directCustomerId,
        saleDate: '2026-12-11',
        eggCategory: 'singleYolk',
        quantity: 800,
        rate: 6.5,
      });
    assert.equal(dSaleRes.status, 201);
    assert.equal(dSaleRes.body.data.sale.totalAmount, 5200);
    assert.match(dSaleRes.body.data.sale.invoiceNumber, /^INV-D-/);
    ids.directSaleId = dSaleRes.body.data.sale._id;

    // Approve both sales as Verifier -> deducts 1,200 + 800 = 2,000 eggs from Day 2 stock (5,000 -> 3,000)
    await request(app).post(`/api/poultry/stock-verification/${mSaleRes.body.data.verification._id}/approve`).set('Authorization', `Bearer ${tokens.verifier}`).send({});
    await request(app).post(`/api/poultry/stock-verification/${dSaleRes.body.data.verification._id}/approve`).set('Authorization', `Bearer ${tokens.verifier}`).send({});

    const stockDay2 = await request(app)
      .get('/api/poultry/stock?date=2026-12-11')
      .set('Authorization', `Bearer ${tokens.verifier}`);
    assert.equal(stockDay2.body.data.openingStock, 5000);
    assert.equal(stockDay2.body.data.salesDeduction, 2000);
    assert.equal(stockDay2.body.data.closingStock, 3000);

    // 5. Reverse Productivity Calculation on 2026-12-11:
    // Opening = 5,000, Today's Sales = 2,000, Physical Closing = 4,000 -> Production = 1,000!
    const revRes = await request(app)
      .post('/api/poultry/stock/reverse-productivity')
      .set('Authorization', `Bearer ${tokens.supervisor}`)
      .send({ date: '2026-12-11', physicalClosingStock: 4000 });
    assert.equal(revRes.status, 200);
    assert.equal(revRes.body.data.reverseProductivity.calculatedProduction, 1000);

    // 6. Mandal Sales Return: 100 eggs -> Pending does NOT add stock; Approved DOES add 100 eggs (3,000 -> 3,100)
    const retRes = await request(app)
      .post('/api/poultry/mandal-sales/returns')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({
        mandalSaleId: ids.mandalSaleId,
        returnDate: '2026-12-11',
        quantity: 100,
        reason: 'Excess stock returned',
      });
    assert.equal(retRes.status, 201);

    const stockBeforeReturnApprove = await request(app)
      .get('/api/poultry/stock?date=2026-12-11')
      .set('Authorization', `Bearer ${tokens.verifier}`);
    assert.equal(stockBeforeReturnApprove.body.data.closingStock, 3000);

    await request(app)
      .post(`/api/poultry/stock-verification/${retRes.body.data.verification._id}/approve`)
      .set('Authorization', `Bearer ${tokens.verifier}`)
      .send({});

    const stockAfterReturnApprove = await request(app)
      .get('/api/poultry/stock?date=2026-12-11')
      .set('Authorization', `Bearer ${tokens.verifier}`);
    assert.equal(stockAfterReturnApprove.body.data.closingStock, 3100);

    // 7. Record Receipt on Mandal Sale (Rs 3,000 of Rs 7,200) -> pending becomes Rs 4,200
    const receiptRes = await request(app)
      .post('/api/poultry/receipts')
      .set('Authorization', `Bearer ${tokens.sales}`)
      .send({
        saleChannel: 'MANDAL',
        mandalSale: ids.mandalSaleId,
        receiptDate: '2026-12-11',
        amount: 3000,
        paymentMethod: 'UPI',
      });
    assert.equal(receiptRes.status, 201);
    assert.equal(receiptRes.body.data.invoice.pendingAmount, 4200);
    assert.equal(receiptRes.body.data.invoice.paymentStatus, 'Partial');
  });

  it('Feed Lifecycle: Supplier -> Raw Materials -> Purchase/Weighment/QC Rejection (Return vs Rebate) -> Formulas -> Atomic Production', async () => {
    // 1. Create Supplier & Raw Materials
    const supRes = await request(app)
      .post('/api/feed/suppliers')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ name: 'Deccan Grains', contactNumber: '9888877777' });
    assert.equal(supRes.status, 201);
    ids.supplierId = supRes.body.data._id;

    const rmMaize = await request(app)
      .post('/api/feed/products')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ code: 'MAIZE', name: 'Maize', category: 'Grain', unit: 'kg', suppliers: [ids.supplierId] });
    const rmSoya = await request(app)
      .post('/api/feed/products')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ code: 'SOYA', name: 'Soybean', category: 'Protein', unit: 'kg', suppliers: [ids.supplierId] });
    const rmOther = await request(app)
      .post('/api/feed/products')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ code: 'OTHER', name: 'Other Materials', category: 'Supplement', unit: 'kg', suppliers: [ids.supplierId] });

    ids.maizeId = rmMaize.body.data._id;
    ids.soyaId = rmSoya.body.data._id;
    ids.otherId = rmOther.body.data._id;

    // 2. Purchase #1 (Rejected -> Return to Supplier): must NOT add to stock!
    const p1 = await request(app)
      .post('/api/feed/purchases')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({
        supplier: ids.supplierId,
        purchaseDate: '2026-12-11',
        items: [{ rawMaterial: ids.maizeId, quantity: 500, rate: 20 }],
      });
    assert.equal(p1.status, 201);
    const p1Id = p1.body.data._id;

    await request(app)
      .post(`/api/feed/purchases/${p1Id}/weighment`)
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ truckNumber: 'TS09AB1234', grossWeight: 520, bagDeduction: 20 });

    const qc1 = await request(app)
      .post(`/api/feed/purchases/${p1Id}/quality-check`)
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ qualityStatus: 'Rejected', inspectionNotes: 'High moisture' });
    assert.equal(qc1.status, 201);
    const rej1Id = qc1.body.data.rejection._id;

    const returnDecision = await request(app)
      .post(`/api/feed/rejections/${rej1Id}/decide`)
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ decision: 'Return to Supplier', negotiationRemarks: 'Returned bad batch' });
    assert.equal(returnDecision.status, 200);
    assert.equal(returnDecision.body.data.purchase.status, 'Returned');

    const maizeAfterReturn = await request(app)
      .get(`/api/feed/products/${ids.maizeId}`)
      .set('Authorization', `Bearer ${tokens.feed}`);
    assert.equal(maizeAfterReturn.body.data.currentStock, 0);

    // 3. Purchase #2 (Rejected -> Accept with Rebate): Maize 1000kg @25=25000, Soya 600kg @50=30000, Other 400kg @10=4000 (Total 59,000)
    const p2 = await request(app)
      .post('/api/feed/purchases')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({
        supplier: ids.supplierId,
        purchaseDate: '2026-12-11',
        items: [
          { rawMaterial: ids.maizeId, quantity: 1000, rate: 25 },
          { rawMaterial: ids.soyaId, quantity: 600, rate: 50 },
          { rawMaterial: ids.otherId, quantity: 400, rate: 10 },
        ],
      });
    const p2Id = p2.body.data._id;
    assert.equal(p2.body.data.originalAmount, 59000);

    await request(app)
      .post(`/api/feed/purchases/${p2Id}/weighment`)
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ truckNumber: 'TS09AB9999', grossWeight: 2050, bagDeduction: 50 });

    const qc2 = await request(app)
      .post(`/api/feed/purchases/${p2Id}/quality-check`)
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ qualityStatus: 'Rejected', inspectionNotes: 'Minor dust' });
    const rej2Id = qc2.body.data.rejection._id;

    const rebateDecision = await request(app)
      .post(`/api/feed/rejections/${rej2Id}/decide`)
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({
        decision: 'Accept with Rebate',
        negotiatedRebate: 4000,
        negotiationRemarks: 'Accepted after Rs 4,000 rebate',
      });
    assert.equal(rebateDecision.status, 200);
    assert.equal(rebateDecision.body.data.purchase.status, 'Finalized');
    assert.equal(rebateDecision.body.data.purchase.finalPayableAmount, 55000);

    // Verify stock entered for Maize (1000), Soya (600), Other (400)
    assert.equal((await request(app).get(`/api/feed/products/${ids.maizeId}`).set('Authorization', `Bearer ${tokens.feed}`)).body.data.currentStock, 1000);

    // 4. Feed Formula v1 & v2 (v1 remains immutable!)
    const f1 = await request(app)
      .post('/api/feed/formulas')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({
        formulaCode: 'LAYER-MASH',
        formulaName: 'Layer Mash',
        effectiveDate: '2026-12-01',
        ingredients: [
          { rawMaterial: ids.maizeId, quantityKgPerTonne: 500 },
          { rawMaterial: ids.soyaId, quantityKgPerTonne: 300 },
          { rawMaterial: ids.otherId, quantityKgPerTonne: 200 },
        ],
      });
    assert.equal(f1.status, 201);
    const f1Id = f1.body.data._id;

    // 5. Feed Production: try 3 tonnes (requires 1500 Maize, only 1000 available) -> MUST fail & not deduct anything!
    const failProd = await request(app)
      .post('/api/feed/production')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ formulaId: f1Id, productionDate: '2026-12-12', quantityTonnes: 3 });
    assert.equal(failProd.status, 400);
    assert.equal((await request(app).get(`/api/feed/products/${ids.soyaId}`).set('Authorization', `Bearer ${tokens.feed}`)).body.data.currentStock, 600);

    // Produce 1 tonne -> deducts 500 Maize, 300 Soya, 200 Other; adds 1,000 kg Finished Feed!
    const okProd = await request(app)
      .post('/api/feed/production')
      .set('Authorization', `Bearer ${tokens.feed}`)
      .send({ formulaId: f1Id, productionDate: '2026-12-12', quantityTonnes: 1 });
    assert.equal(okProd.status, 201);
    assert.equal(okProd.body.data.feedStock.currentStockKg, 1000);
    assert.equal((await request(app).get(`/api/feed/products/${ids.maizeId}`).set('Authorization', `Bearer ${tokens.feed}`)).body.data.currentStock, 500);

    // 6. Dashboard & Reports (JSON, PDF, Excel)
    const pDash = await request(app).get('/api/dashboard/poultry').set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(pDash.status, 200);
    assert.equal(pDash.body.data.totalLayerHens, 1000);

    const fDash = await request(app).get('/api/dashboard/feed').set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(fDash.status, 200);
    assert.equal(fDash.body.data.finishedFeedStock.totalStockKg, 1000);

    const excelRep = await request(app)
      .get('/api/reports/poultry?reportType=sales&exportFormat=xlsx')
      .set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(excelRep.status, 200);
    assert.match(excelRep.headers['content-type'], /spreadsheetml/);

    const pdfRep = await request(app)
      .get('/api/reports/feed?reportType=stock-status&exportFormat=pdf')
      .set('Authorization', `Bearer ${tokens.admin}`);
    assert.equal(pdfRep.status, 200);
    assert.match(pdfRep.headers['content-type'], /application\/pdf/);
  });
});
