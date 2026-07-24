import Review from '../models/Review.js';
import Event from '../models/Event.js';
import Booking from '../models/Booking.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created, paginated, parsePagination } from '../utils/ApiResponse.js';

/**
 * GET /api/events/:eventId/reviews   (public)
 */
export const listReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10 });

  const filter = { event: req.params.eventId };

  const [reviews, total, distribution] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
    // Star breakdown for the rating summary bars.
    Review.aggregate([
      { $match: filter },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  distribution.forEach((d) => { breakdown[d._id] = d.count; });

  return res.status(200).json({
    success: true,
    data: reviews,
    message: '',
    meta: {
      page, limit, total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      breakdown,
    },
  });
});

/**
 * POST /api/events/:eventId/reviews   (auth)
 *
 * Only people who actually booked may review, which is what keeps ratings
 * meaningful — otherwise a competitor or a bot can bury an event without ever
 * buying a ticket.
 */
export const createReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const eventId = req.params.eventId;

  const event = await Event.findById(eventId).select('_id organizer');
  if (!event) throw ApiError.notFound('Event not found');

  if (event.organizer.equals(req.user._id)) {
    throw ApiError.forbidden('You cannot review your own event', { code: 'OWN_EVENT' });
  }

  const booking = await Booking.findOne({
    event: eventId,
    user: req.user._id,
    bookingStatus: 'confirmed',
  }).select('checkedIn');

  if (!booking) {
    throw ApiError.forbidden('Only people who booked this event can review it', {
      code: 'NOT_AN_ATTENDEE',
    });
  }

  if (await Review.exists({ event: eventId, user: req.user._id })) {
    throw ApiError.conflict('You have already reviewed this event', { code: 'ALREADY_REVIEWED' });
  }

  const review = await Review.create({
    event: eventId,
    user: req.user._id,
    rating,
    comment,
    // A scanned ticket proves attendance, not just purchase.
    verifiedAttendee: Boolean(booking.checkedIn),
  });

  await review.populate('user', 'name avatar');

  return created(res, { review }, 'Thanks for your review');
});

/**
 * PUT /api/reviews/:id   (owner)
 */
export const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw ApiError.notFound('Review not found');

  if (!review.user.equals(req.user._id)) {
    throw ApiError.forbidden('You can only edit your own reviews');
  }

  if (req.body.rating !== undefined) review.rating = req.body.rating;
  if (req.body.comment !== undefined) review.comment = req.body.comment;

  // save() rather than an update query, so the post-save hook recomputes the
  // event's cached rating.
  await review.save();
  await review.populate('user', 'name avatar');

  return ok(res, { review }, 'Review updated');
});

/**
 * DELETE /api/reviews/:id   (owner | admin)
 */
export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw ApiError.notFound('Review not found');

  if (!review.user.equals(req.user._id) && req.user.role !== 'admin') {
    throw ApiError.forbidden('You can only delete your own reviews');
  }

  // Document-level delete so the post-delete hook fires and the event's
  // rating is recalculated.
  await review.deleteOne();

  return ok(res, null, 'Review deleted');
});

/**
 * GET /api/reviews/mine   (auth)
 */
export const myReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const [reviews, total] = await Promise.all([
    Review.find({ user: req.user._id })
      .populate('event', 'title slug image date')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Review.countDocuments({ user: req.user._id }),
  ]);

  return paginated(res, reviews, { page, limit, total });
});
