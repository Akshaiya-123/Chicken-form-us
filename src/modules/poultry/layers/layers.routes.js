const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./layers.controller');
const {
  createBuildingSchema,
  updateBuildingSchema,
  allocateToLayerSchema,
  transferLayerSchema,
  layerMortalitySchema,
} = require('./layers.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getAllocations);
router.get('/counts', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), controller.getCounts);

router.get('/buildings', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getBuildings);
router.post('/buildings', requirePermissions(perm(MODULES.LAYERS, ACTIONS.CREATE)), validate({ body: createBuildingSchema }), controller.createBuilding);
router.get('/buildings/:id', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getBuilding);
router.patch('/buildings/:id', requirePermissions(perm(MODULES.LAYERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateBuildingSchema }), controller.updateBuilding);
router.put('/buildings/:id', requirePermissions(perm(MODULES.LAYERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateBuildingSchema }), controller.updateBuilding);

router.post('/allocate', requirePermissions(perm(MODULES.LAYERS, ACTIONS.CREATE)), validate({ body: allocateToLayerSchema }), controller.allocate);
router.post('/transfer', requirePermissions(perm(MODULES.LAYERS, ACTIONS.CREATE)), validate({ body: transferLayerSchema }), controller.transfer);

router.get('/allocations', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getAllocations);
router.get('/allocations/:id', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getAllocation);
router.post('/:id/mortality', requirePermissions(perm(MODULES.LAYERS, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: layerMortalitySchema }), controller.recordMortality);
router.post('/allocations/:id/mortality', requirePermissions(perm(MODULES.LAYERS, ACTIONS.CREATE)), validate({ params: objectIdParamSchema, body: layerMortalitySchema }), controller.recordMortality);
router.get('/allocations/:id/lifecycle', requirePermissions(perm(MODULES.LAYERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getLifecycle);

module.exports = router;
