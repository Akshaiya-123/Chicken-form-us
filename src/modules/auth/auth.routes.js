const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authenticate = require('../../middleware/authenticate');
const validate = require('../../middleware/validate');
const { env } = require('../../config/env');
const controller = require('./auth.controller');
const {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
} = require('./auth.validation');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});

router.post('/login', authLimiter, validate({ body: loginSchema }), controller.login);
router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), controller.forgotPassword);
router.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), controller.resetPassword);

router.post('/logout', authenticate, controller.logout);
router.post('/change-password', authenticate, validate({ body: changePasswordSchema }), controller.changePassword);
router.get('/profile', authenticate, controller.getProfile);
router.patch('/profile', authenticate, validate({ body: updateProfileSchema }), controller.updateProfile);
router.get('/me', authenticate, controller.getProfile);
router.put('/me', authenticate, validate({ body: updateProfileSchema }), controller.updateProfile);
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), controller.updateProfile);

module.exports = router;
