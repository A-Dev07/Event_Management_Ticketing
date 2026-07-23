import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Rate limiters. Limits match the table in docs/API.md.
 *
 * Disabled in development — hitting a 429 while iterating on the login form is
 * pure friction, and the limits only protect a public deployment.
 */
const shared = {
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isDev,
  message: { success: false, message: 'Too many requests, please try again later', code: 'RATE_LIMITED' },
};

/** 100 requests / 15 min — applied to all of /api. */
export const generalLimiter = rateLimit({ ...shared, windowMs: 15 * 60 * 1000, limit: 100 });

/**
 * 5 attempts / 15 min for login and register.
 *
 * Counts only failures, so a legitimate user repeatedly logging in across
 * devices is never locked out, while credential stuffing is throttled.
 */
export const authLimiter = rateLimit({
  ...shared,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many attempts. Try again in 15 minutes.', code: 'RATE_LIMITED' },
});

/** 3 / hour — password reset emails are expensive and abusable. */
export const passwordResetLimiter = rateLimit({
  ...shared,
  windowMs: 60 * 60 * 1000,
  limit: 3,
  message: { success: false, message: 'Too many reset requests. Try again in an hour.', code: 'RATE_LIMITED' },
});
