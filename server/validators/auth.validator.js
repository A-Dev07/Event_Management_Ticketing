import { z } from 'zod';

/**
 * Request schemas for auth and user routes.
 *
 * Kept apart from controllers so the frontend team can read the exact
 * accepted shape in one place, alongside docs/API.md.
 */

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address');

/*
 * Password policy: 8+ characters with at least one letter and one digit.
 *
 * Deliberately not demanding symbols and mixed case — NIST guidance is that
 * aggressive composition rules push people toward "Passw0rd!" and reuse.
 * Length is what matters.
 */
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const name = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name cannot exceed 60 characters');

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,20}$/, 'Please provide a valid phone number')
  .optional()
  .or(z.literal(''));

export const registerSchema = z.object({
  name,
  email,
  password,
  phone,
  // 'admin' is absent on purpose — self-registering as an admin must be
  // impossible. Admins are created by the seed script or promoted by
  // another admin.
  role: z.enum(['user', 'organizer']).default('user'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password,
});

export const updateProfileSchema = z.object({
  name: name.optional(),
  phone,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: password,
});

export const listUsersSchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  role: z.enum(['user', 'organizer', 'admin']).optional(),
  search: z.string().trim().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive is required' }),
});

export const mongoIdSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id'),
});
