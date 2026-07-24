import mongoose from 'mongoose';
import Event from '../models/Event.js';
import Category from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created, paginated, parsePagination } from '../utils/ApiResponse.js';
import { uploadImage, deleteImage } from '../services/cloudinary.service.js';

const ORGANIZER_FIELDS = 'name avatar';
const CATEGORY_FIELDS = 'name slug icon color';

const SORT_MAP = {
  date: { date: 1 },
  '-date': { date: -1 },
  price: { price: 1 },
  '-price': { price: -1 },
  createdAt: { createdAt: 1 },
  '-createdAt': { createdAt: -1 },
  '-popularity': { bookingCount: -1, createdAt: -1 },
  '-rating': { avgRating: -1, reviewCount: -1 },
};

/**
 * Translates validated query params into a Mongo filter.
 *
 * Shared by the public listing and the organizer's own listing so the two
 * can't drift apart in what they support.
 */
async function buildFilter(query) {
  const filter = {};
  const {
    search, category, location, minPrice, maxPrice,
    startDate, endDate, isFree, upcoming, featured, near, radius,
  } = query;

  if (search) filter.$text = { $search: search };

  if (category) {
    // The UI filters by slug; accept an ObjectId too so either works.
    if (mongoose.isValidObjectId(category)) {
      filter.category = category;
    } else {
      const found = await Category.findOne({ slug: category }).select('_id').lean();
      // Unknown slug must return zero results, not silently ignore the filter.
      filter.category = found?._id ?? new mongoose.Types.ObjectId();
    }
  }

  if (location) {
    const safe = location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.location = { $regex: safe, $options: 'i' };
  }

  if (isFree === true) filter.price = 0;
  else if (isFree === false) filter.price = { $gt: 0 };

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = { ...(typeof filter.price === 'object' ? filter.price : {}) };
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  if (startDate || endDate || upcoming) {
    filter.date = {};
    if (upcoming) filter.date.$gte = new Date();
    if (startDate) filter.date.$gte = startDate;
    if (endDate) filter.date.$lte = endDate;
  }

  if (featured !== undefined) filter.isFeatured = featured;

  if (near) {
    const [lat, lng] = near.split(',').map(Number);
    filter.geo = {
      $geoWithin: {
        // $centerSphere takes radians: kilometres ÷ Earth's radius.
        $centerSphere: [[lng, lat], (radius ?? 25) / 6378.1],
      },
    };
  }

  return filter;
}

function resolveSort(sort, hasSearch) {
  if (sort) return SORT_MAP[sort];
  // With a text search and no explicit sort, relevance beats recency.
  if (hasSearch) return { score: { $meta: 'textScore' } };
  return { date: 1 };
}

/**
 * GET /api/events   (public)
 *
 * Only approved events are visible here. Organizers see their own pending
 * and rejected events through GET /events/organizer/mine.
 */
export const listEvents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const filter = { ...(await buildFilter(req.query)), status: 'approved' };
  const sort = resolveSort(req.query.sort, Boolean(req.query.search));

  const projection = req.query.search ? { score: { $meta: 'textScore' } } : {};

  const [events, total] = await Promise.all([
    Event.find(filter, projection)
      .populate('category', CATEGORY_FIELDS)
      .populate('organizer', ORGANIZER_FIELDS)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Event.countDocuments(filter),
  ]);

  return paginated(res, events, { page, limit, total });
});

/**
 * GET /api/events/:idOrSlug   (public, viewer-aware)
 *
 * Unapproved events are visible only to their organizer and to admins —
 * otherwise anyone could read pending submissions by guessing a slug.
 */
export const getEvent = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;

  const query = mongoose.isValidObjectId(idOrSlug)
    ? { _id: idOrSlug }
    : { slug: idOrSlug };

  const event = await Event.findOne(query)
    .populate('category', CATEGORY_FIELDS)
    .populate('organizer', ORGANIZER_FIELDS);

  if (!event) throw ApiError.notFound('Event not found');

  if (event.status !== 'approved') {
    const isOwner = req.user && event.organizer._id.equals(req.user._id);
    const isAdmin = req.user?.role === 'admin';
    if (!isOwner && !isAdmin) throw ApiError.notFound('Event not found');
  }

  return ok(res, { event: event.toJSON() });
});

/**
 * POST /api/events   (organizer | admin)
 *
 * Always created as `pending`. An organizer cannot publish directly —
 * approval is an admin action.
 */
export const createEvent = asyncHandler(async (req, res) => {
  const { lat, lng, ...body } = req.body;

  const category = await Category.findById(body.category);
  if (!category) {
    throw ApiError.badRequest('That category does not exist', {
      errors: [{ field: 'category', message: 'Unknown category' }],
    });
  }

  let image = null;
  let imagePublicId = null;

  if (req.file) {
    const uploaded = await uploadImage(req.file.buffer, { folder: 'eventhub/events' });
    image = uploaded.url;
    imagePublicId = uploaded.publicId;
  }

  const event = await Event.create({
    ...body,
    coordinates: lat != null && lng != null ? { lat, lng } : undefined,
    image,
    imagePublicId,
    availableSeats: body.totalSeats,
    organizer: req.user._id,
    status: 'pending',
  });

  await event.populate([
    { path: 'category', select: CATEGORY_FIELDS },
    { path: 'organizer', select: ORGANIZER_FIELDS },
  ]);

  return created(
    res,
    { event: event.toJSON() },
    'Event submitted successfully and is awaiting approval',
  );
});

/**
 * PUT /api/events/:id   (owner | admin)
 */
export const updateEvent = asyncHandler(async (req, res) => {
  const { lat, lng, ...body } = req.body;

  const event = await Event.findById(req.params.id).select('+imagePublicId');
  if (!event) throw ApiError.notFound('Event not found');

  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && !event.organizer.equals(req.user._id)) {
    throw ApiError.forbidden('You can only edit your own events');
  }

  if (body.category) {
    const exists = await Category.exists({ _id: body.category });
    if (!exists) {
      throw ApiError.badRequest('That category does not exist', {
        errors: [{ field: 'category', message: 'Unknown category' }],
      });
    }
  }

  /*
   * Capacity changes must preserve seats already sold.
   *
   * availableSeats is moved by the delta rather than reset to totalSeats —
   * resetting would wipe out existing reservations and oversell the event.
   */
  if (body.totalSeats !== undefined && body.totalSeats !== event.totalSeats) {
    const sold = event.totalSeats - event.availableSeats;
    if (body.totalSeats < sold) {
      throw ApiError.conflict(
        `Cannot reduce capacity to ${body.totalSeats} — ${sold} ticket(s) are already booked`,
        { code: 'CAPACITY_BELOW_SOLD' },
      );
    }
    event.availableSeats = body.totalSeats - sold;
  }

  /*
   * Material edits send an approved event back for review.
   *
   * Without this an organizer could get an innocuous event approved and then
   * rewrite it into something else. Price and seat changes are excluded —
   * those are routine and re-reviewing them would make the platform unusable.
   */
  const REVIEW_TRIGGERS = ['title', 'description', 'category'];
  const materiallyChanged =
    REVIEW_TRIGGERS.some((f) => body[f] !== undefined && String(body[f]) !== String(event[f])) ||
    Boolean(req.file);

  Object.assign(event, body);

  if (lat != null && lng != null) event.coordinates = { lat, lng };

  if (req.file) {
    const previousId = event.imagePublicId;
    const uploaded = await uploadImage(req.file.buffer, { folder: 'eventhub/events' });
    event.image = uploaded.url;
    event.imagePublicId = uploaded.publicId;
    // Only after the new upload succeeds, so a failed replace leaves the
    // original image intact.
    if (previousId) deleteImage(previousId).catch(() => {});
  }

  if (materiallyChanged && event.status === 'approved' && !isAdmin) {
    event.status = 'pending';
    event.rejectionReason = undefined;
  }

  await event.save();
  await event.populate([
    { path: 'category', select: CATEGORY_FIELDS },
    { path: 'organizer', select: ORGANIZER_FIELDS },
  ]);

  const message =
    materiallyChanged && event.status === 'pending' && !isAdmin
      ? 'Event updated and resubmitted for approval'
      : 'Event updated successfully';

  return ok(res, { event: event.toJSON() }, message);
});

/**
 * DELETE /api/events/:id   (owner | admin)
 */
export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id).select('+imagePublicId');
  if (!event) throw ApiError.notFound('Event not found');

  if (req.user.role !== 'admin' && !event.organizer.equals(req.user._id)) {
    throw ApiError.forbidden('You can only delete your own events');
  }

  /*
   * Refuse while confirmed bookings exist — deleting would strand paid
   * attendees with tickets to an event that no longer exists.
   *
   * The Booking model arrives in Module 5, so this resolves it lazily and
   * skips the check until then rather than crashing on a missing model.
   */
  const Booking = mongoose.models.Booking;
  if (Booking) {
    const confirmed = await Booking.countDocuments({
      event: event._id,
      bookingStatus: 'confirmed',
    });

    if (confirmed > 0) {
      throw ApiError.conflict(
        `Cannot delete: ${confirmed} confirmed booking(s) exist. Cancel and refund them first.`,
        { code: 'HAS_BOOKINGS' },
      );
    }
  }

  if (event.imagePublicId) deleteImage(event.imagePublicId).catch(() => {});
  await event.deleteOne();

  return ok(res, null, 'Event deleted successfully');
});

/**
 * GET /api/events/organizer/mine   (organizer | admin)
 *
 * Returns every status, so an organizer can see what's still pending or
 * why something was rejected.
 */
export const getMyEvents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const filter = { ...(await buildFilter(req.query)), organizer: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('category', CATEGORY_FIELDS)
      .sort(req.query.sort ? SORT_MAP[req.query.sort] : { createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Event.countDocuments(filter),
  ]);

  return paginated(res, events, { page, limit, total });
});

/**
 * PATCH /api/events/:id/status   (admin)
 */
export const updateEventStatus = asyncHandler(async (req, res) => {
  const { status, rejectionReason } = req.body;

  const event = await Event.findById(req.params.id);
  if (!event) throw ApiError.notFound('Event not found');

  event.status = status;
  event.rejectionReason = status === 'rejected' ? rejectionReason : undefined;
  await event.save();

  await event.populate([
    { path: 'category', select: CATEGORY_FIELDS },
    { path: 'organizer', select: ORGANIZER_FIELDS },
  ]);

  // TODO(Module 11): notify the organizer of approval or rejection.

  return ok(res, { event: event.toJSON() }, `Event ${status} successfully`);
});

/**
 * GET /api/events/admin/all   (admin)
 *
 * Every event regardless of status — the approval queue.
 */
export const listAllEvents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });

  const filter = await buildFilter(req.query);
  if (req.query.status) filter.status = req.query.status;

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('category', CATEGORY_FIELDS)
      .populate('organizer', ORGANIZER_FIELDS)
      .sort(req.query.sort ? SORT_MAP[req.query.sort] : { createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Event.countDocuments(filter),
  ]);

  return paginated(res, events, { page, limit, total });
});
