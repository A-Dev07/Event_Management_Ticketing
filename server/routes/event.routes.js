/**
 * Event routes — owned by BE1.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';

import {
  listEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  getMyEvents,
  updateEventStatus,
  listAllEvents,
} from '../controllers/event.controller.js';
import { listReviews, createReview } from '../controllers/review.controller.js';
import { protect, requireRole, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadSingleImage, verifyImageBytes } from '../middleware/upload.js';
import { reviewBodySchema, reviewEventParam } from '../validators/event.validator.js';
import {
  createEventSchema,
  updateEventSchema,
  listEventsSchema,
  organizerEventsSchema,
  updateEventStatusSchema,
  eventIdParam,
  idOrSlugParam,
} from '../validators/event.validator.js';

const router = Router();

/*
 * ⚠ ORDER MATTERS
 *
 * Express matches routes top to bottom, so every literal path must be
 * declared before the `/:idOrSlug` catch-all. Move /organizer/mine below it
 * and Express treats "organizer" as a slug, returning 404 for the whole
 * organizer dashboard.
 */

// ── Organizer ───────────────────────────────────────────────
router.get(
  '/organizer/mine',
  protect,
  requireRole('organizer', 'admin'),
  validate({ query: organizerEventsSchema }),
  getMyEvents,
);

// ── Admin ───────────────────────────────────────────────────
router.get(
  '/admin/all',
  protect,
  requireRole('admin'),
  validate({ query: organizerEventsSchema }),
  listAllEvents,
);

// ── Reviews (nested under an event) ─────────────────────────
// Declared before /:idOrSlug so "reviews" isn't matched as a slug.
router.get('/:eventId/reviews', validate({ params: reviewEventParam }), listReviews);
router.post(
  '/:eventId/reviews',
  protect,
  validate({ params: reviewEventParam, body: reviewBodySchema }),
  createReview,
);

// ── Public ──────────────────────────────────────────────────
router.get('/', validate({ query: listEventsSchema }), listEvents);

// optionalAuth so an organizer or admin can preview their own unapproved
// event, while anonymous visitors get a 404 for it.
router.get('/:idOrSlug', optionalAuth, validate({ params: idOrSlugParam }), getEvent);

// ── Create / update / delete ────────────────────────────────
// The multipart parser runs before validation, because the validator reads
// text fields that only exist once multer has parsed the body.
router.post(
  '/',
  protect,
  requireRole('organizer', 'admin'),
  uploadSingleImage('image'),
  verifyImageBytes,
  validate({ body: createEventSchema }),
  createEvent,
);

router.put(
  '/:id',
  protect,
  requireRole('organizer', 'admin'),
  uploadSingleImage('image'),
  verifyImageBytes,
  validate({ params: eventIdParam, body: updateEventSchema }),
  updateEvent,
);

router.delete(
  '/:id',
  protect,
  requireRole('organizer', 'admin'),
  validate({ params: eventIdParam }),
  deleteEvent,
);

router.patch(
  '/:id/status',
  protect,
  requireRole('admin'),
  validate({ params: eventIdParam, body: updateEventStatusSchema }),
  updateEventStatus,
);

export default router;
