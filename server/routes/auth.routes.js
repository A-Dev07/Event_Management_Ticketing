/**
 * Auth routes — owned by BE1.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';

import {
  register,
  login,
  refresh,
  logout,
  me,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimit.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Throttled: these are the endpoints worth brute-forcing.
router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);

router.post('/forgot-password', passwordResetLimiter, validate({ body: forgotPasswordSchema }), forgotPassword);
router.post('/reset-password', passwordResetLimiter, validate({ body: resetPasswordSchema }), resetPassword);

// Reads the httpOnly cookie rather than a Bearer token, so no `protect`.
router.post('/refresh', refresh);
router.post('/logout', logout);

router.get('/me', protect, me);

export default router;
