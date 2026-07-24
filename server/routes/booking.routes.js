/**
 * Booking routes — owned by BE2.
 * Shapes are defined in docs/API.md.
 */
import { Router } from 'express';

import { z } from 'zod';

import {
  createBooking,
  getMyBookings,
  getBooking,
  cancelBooking,
  getEventBookings,
  getTicketPdf,
  getTicketQr,
  verifyTicket,
  resendTicket,
} from '../controllers/booking.controller.js';
import { protect, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createBookingSchema,
  cancelBookingSchema,
  listBookingsSchema,
  bookingIdParam,
  eventIdParam,
} from '../validators/booking.validator.js';

const router = Router();

// Every booking route requires a signed-in user.
router.use(protect);

/*
 * ⚠ Literal paths before /:id, or Express treats "my" as an ObjectId and the
 * validator rejects it with a 422.
 */
router.get('/my', validate({ query: listBookingsSchema }), getMyBookings);

// Ticket scanning at the door.
router.post(
  '/verify',
  requireRole('organizer', 'admin'),
  validate({ body: z.object({ token: z.string().min(1, 'A ticket token is required') }) }),
  verifyTicket,
);

router.get(
  '/event/:eventId',
  requireRole('organizer', 'admin'),
  validate({ params: eventIdParam, query: listBookingsSchema }),
  getEventBookings,
);

router.post('/', validate({ body: createBookingSchema }), createBooking);

router.get('/:id', validate({ params: bookingIdParam }), getBooking);

// Declared before the bare /:id delete so the literal suffixes match first.
router.get('/:id/ticket.pdf', validate({ params: bookingIdParam }), getTicketPdf);
router.get('/:id/qr', validate({ params: bookingIdParam }), getTicketQr);
router.post('/:id/resend', validate({ params: bookingIdParam }), resendTicket);

router.delete(
  '/:id',
  validate({ params: bookingIdParam, body: cancelBookingSchema }),
  cancelBooking,
);

export default router;
