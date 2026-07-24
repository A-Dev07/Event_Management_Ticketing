import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

export const createBookingSchema = z.object({
  eventId: objectId,
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'You must book at least 1 ticket')
    // Mirrors the model's cap and the stepper limit on the event page.
    .max(10, 'You cannot book more than 10 tickets at once'),
  couponCode: z.string().trim().max(20).optional().or(z.literal('')),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(200).optional(),
});

export const listBookingsSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  status: z.enum(['pending', 'confirmed', 'cancelled', 'expired']).optional(),
});

export const bookingIdParam = z.object({ id: objectId });
export const eventIdParam = z.object({ eventId: objectId });

export const validateCouponSchema = z.object({
  code: z.string().trim().min(3, 'Enter a coupon code').max(20),
  eventId: objectId,
  quantity: z.coerce.number().int().min(1).max(10),
});

export const createCouponSchema = z.object({
  code: z.string().trim().min(3).max(20),
  description: z.string().trim().max(200).optional(),
  type: z.enum(['percentage', 'fixed']),
  value: z.coerce.number().positive('Discount must be greater than 0'),
  maxDiscount: z.coerce.number().min(0).optional().nullable(),
  minAmount: z.coerce.number().min(0).optional(),
  applicableEvents: z.array(objectId).optional(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  perUserLimit: z.coerce.number().int().positive().optional(),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date(),
  isActive: z.boolean().optional(),
});
