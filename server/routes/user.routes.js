/**
 * User routes — owned by BE1.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';

import {
  getProfile,
  updateProfile,
  changePassword,
  listUsers,
  getUser,
  updateUserStatus,
  deleteUser,
} from '../controllers/user.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadSingleImage, verifyImageBytes } from '../middleware/upload.js';
import {
  updateProfileSchema,
  changePasswordSchema,
  listUsersSchema,
  updateUserStatusSchema,
  mongoIdSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Everything below requires a signed-in user.
router.use(protect);

// ── Own account ─────────────────────────────────────────────
router.get('/profile', getProfile);
// Accepts JSON or multipart — multer passes plain JSON bodies through
// untouched, so both content types hit the same handler.
router.put(
  '/profile',
  uploadSingleImage('avatar'),
  verifyImageBytes,
  validate({ body: updateProfileSchema }),
  updateProfile,
);
router.put('/password', validate({ body: changePasswordSchema }), changePassword);

// ── Admin ───────────────────────────────────────────────────
// Declared after the /profile routes so a literal path is never shadowed
// by the /:id parameter route.
router.use(requireRole('admin'));

router.get('/', validate({ query: listUsersSchema }), listUsers);
router.get('/:id', validate({ params: mongoIdSchema }), getUser);
router.patch(
  '/:id/status',
  validate({ params: mongoIdSchema, body: updateUserStatusSchema }),
  updateUserStatus,
);
router.delete('/:id', validate({ params: mongoIdSchema }), deleteUser);

export default router;
