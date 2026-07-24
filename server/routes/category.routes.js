/**
 * Category routes — owned by BE1.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';
import { z } from 'zod';

import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { mongoIdSchema } from '../validators/auth.validator.js';

const categoryBody = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(40),
  description: z.string().trim().max(200).optional(),
  icon: z.string().trim().max(40).optional(),
  color: z.string().trim().max(80).optional(),
});

const router = Router();

router.get('/', listCategories);

// ── Admin ───────────────────────────────────────────────────
router.post('/', protect, requireRole('admin'), validate({ body: categoryBody }), createCategory);

router.put(
  '/:id',
  protect,
  requireRole('admin'),
  validate({ params: mongoIdSchema, body: categoryBody.partial() }),
  updateCategory,
);

router.delete(
  '/:id',
  protect,
  requireRole('admin'),
  validate({ params: mongoIdSchema }),
  deleteCategory,
);

export default router;
