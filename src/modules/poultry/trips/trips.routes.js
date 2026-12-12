const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./trips.controller');
const { createTripSchema, updateTripSchema } = require('./trips.validation');

const router = express.Router();

router.use(authenticate);

router.get('/summary', requirePermissions(perm(MODULES.TRIPS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getTripSummary);
router.get('/', requirePermissions(perm(MODULES.TRIPS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getTrips);
router.post('/', requirePermissions(perm(MODULES.TRIPS, ACTIONS.CREATE)), validate({ body: createTripSchema }), controller.createTrip);
router.get('/:id', requirePermissions(perm(MODULES.TRIPS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getTrip);
router.patch('/:id', requirePermissions(perm(MODULES.TRIPS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateTripSchema }), controller.updateTrip);

module.exports = router;
