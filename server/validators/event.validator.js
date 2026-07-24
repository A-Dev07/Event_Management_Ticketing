import { z } from 'zod';

/**
 * Event request schemas.
 *
 * Note the `z.coerce` usage throughout the create/update bodies: these
 * endpoints accept multipart/form-data for the image upload, and every
 * multipart field arrives as a string. Without coercion, `price=799` would
 * fail an z.number() check on a perfectly valid request.
 */

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Time must be in HH:MM format (24-hour)');

const futureDate = z.coerce
  .date({ errorMap: () => ({ message: 'Provide a valid date' }) })
  .refine((d) => d.getTime() > Date.now(), 'Event date must be in the future');

export const createEventSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
  category: objectId,
  location: z.string().trim().min(2, 'Location is required').max(100),
  venue: z.string().trim().min(2, 'Venue is required').max(200),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  date: futureDate,
  time: timeString,
  price: z.coerce.number().int('Price must be a whole number').min(0, 'Price cannot be negative'),
  totalSeats: z.coerce.number().int().min(1, 'There must be at least 1 seat').max(1_000_000),
});

/**
 * Every field optional — a PUT here is a partial update, so an organizer
 * changing only the price doesn't have to resend the whole event.
 *
 * `date` is not required to be in the future on update: an organizer must
 * still be able to correct a typo on an event that has already started.
 */
export const updateEventSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(20).max(5000).optional(),
  category: objectId.optional(),
  location: z.string().trim().min(2).max(100).optional(),
  venue: z.string().trim().min(2).max(200).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  date: z.coerce.date().optional(),
  time: timeString.optional(),
  price: z.coerce.number().int().min(0).optional(),
  totalSeats: z.coerce.number().int().min(1).max(1_000_000).optional(),
});

export const listEventsSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().optional(), // slug or ObjectId
  location: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  isFree: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  upcoming: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  featured: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),

  // "lat,lng" — paired with `radius` in km.
  near: z
    .string()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, 'near must be "lat,lng"')
    .optional(),
  radius: z.coerce.number().positive().max(500).optional(),

  /*
   * Whitelisted rather than passed through to .sort(). An arbitrary
   * user-supplied sort key lets anyone force a full collection scan on an
   * unindexed field.
   */
  sort: z
    .enum(['date', '-date', 'price', '-price', '-createdAt', 'createdAt', '-popularity', '-rating'])
    .optional(),
});

export const organizerEventsSchema = listEventsSchema.extend({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export const updateEventStatusSchema = z
  .object({
    status: z.enum(['pending', 'approved', 'rejected']),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.status !== 'rejected' || Boolean(d.rejectionReason), {
    message: 'A reason is required when rejecting an event',
    path: ['rejectionReason'],
  });

export const eventIdParam = z.object({ id: objectId });

// Accepts either an ObjectId or a slug, since GET /events/:idOrSlug serves both.
export const idOrSlugParam = z.object({
  idOrSlug: z.string().trim().min(1),
});

export const reviewEventParam = z.object({ eventId: objectId });

export const reviewBodySchema = z.object({
  rating: z.coerce
    .number()
    .int('Rating must be a whole number')
    .min(1, 'Please choose between 1 and 5 stars')
    .max(5, 'Please choose between 1 and 5 stars'),
  comment: z.string().trim().max(1000, 'Review cannot exceed 1000 characters').optional(),
});
