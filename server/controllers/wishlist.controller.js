import Wishlist from '../models/Wishlist.js';
import Event from '../models/Event.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, paginated, parsePagination } from '../utils/ApiResponse.js';

/**
 * GET /api/wishlist   (auth)
 */
export const getWishlist = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const [items, total] = await Promise.all([
    Wishlist.find({ user: req.user._id })
      .populate({
        path: 'event',
        select: 'title slug image date time venue location price availableSeats totalSeats status avgRating',
        populate: { path: 'category', select: 'name slug' },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Wishlist.countDocuments({ user: req.user._id }),
  ]);

  /*
   * Drop entries whose event has been deleted.
   *
   * populate() yields null for a missing reference, and the frontend would
   * crash reading .title off it. Filtering here keeps a stale row from
   * breaking the whole page.
   */
  const events = items.filter((i) => i.event).map((i) => ({ ...i.event, wishlistedAt: i.createdAt }));

  return paginated(res, events, { page, limit, total });
});

/**
 * POST /api/wishlist/:eventId   (auth) — toggles.
 *
 * One endpoint rather than separate add/remove: the heart button doesn't
 * need to know the current state, which removes a whole class of bug where
 * the UI and the database disagree.
 */
export const toggleWishlist = asyncHandler(async (req, res) => {
  const { eventId } = req.params;

  if (!(await Event.exists({ _id: eventId }))) {
    throw ApiError.notFound('Event not found');
  }

  const existing = await Wishlist.findOneAndDelete({ user: req.user._id, event: eventId });

  if (existing) {
    return ok(res, { wishlisted: false }, 'Removed from your wishlist');
  }

  try {
    await Wishlist.create({ user: req.user._id, event: eventId });
  } catch (err) {
    // Two rapid taps can race; the unique index rejects the second. The
    // desired end state is already reached, so report success.
    if (err.code !== 11000) throw err;
  }

  return ok(res, { wishlisted: true }, 'Saved to your wishlist');
});

/**
 * GET /api/wishlist/check/:eventId   (auth)
 *
 * Lets the event page render the heart in the right state on load.
 */
export const checkWishlist = asyncHandler(async (req, res) => {
  const exists = await Wishlist.exists({ user: req.user._id, event: req.params.eventId });
  return ok(res, { wishlisted: Boolean(exists) });
});
