const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./products.controller');
const {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
} = require('./products.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_PRODUCTS, ACTIONS.READ)), validate({ query: listProductsQuerySchema }), controller.getProducts);
router.post('/', requirePermissions(perm(MODULES.FEED_PRODUCTS, ACTIONS.CREATE)), validate({ body: createProductSchema }), controller.createProduct);
router.get('/:id', requirePermissions(perm(MODULES.FEED_PRODUCTS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getProduct);
router.patch('/:id', requirePermissions(perm(MODULES.FEED_PRODUCTS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateProductSchema }), controller.updateProduct);
router.put('/:id', requirePermissions(perm(MODULES.FEED_PRODUCTS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateProductSchema }), controller.updateProduct);

module.exports = router;
