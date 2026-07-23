/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  SHARED FILE — see docs/TEAM.md                                  ║
 * ║  Every router is already mounted below. Adding a feature means    ║
 * ║  filling in the router file, not editing this one.                ║
 * ║  If you must change something here: change only your line,        ║
 * ║  commit it alone, and push immediately.                           ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import { env } from './config/env.js';
import { ApiError } from './utils/ApiError.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { generalLimiter } from './middleware/rateLimit.js';

import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import eventRoutes from './routes/event.routes.js';
import categoryRoutes from './routes/category.routes.js';
import reviewRoutes from './routes/review.routes.js';
import wishlistRoutes from './routes/wishlist.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import couponRoutes from './routes/coupon.routes.js';
import reportRoutes from './routes/report.routes.js';

const app = express();

// Render/Vercel sit behind a proxy. Without this, req.ip is the proxy's
// address — so the rate limiter buckets every user together — and `secure`
// cookies are never set because Express thinks the connection is plain HTTP.
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

app.use(
  cors({
    origin(origin, callback) {
      // No origin = curl, Postman, server-to-server. Allowed.
      if (!origin) return callback(null, true);
      if (env.allowedOrigins.includes(origin)) return callback(null, true);
      // An ApiError (not a bare Error) so this surfaces as a clean 403 rather
      // than a 500 with a stack trace. A blocked origin is almost always a
      // CLIENT_URL misconfiguration, and the message should say so.
      callback(
        ApiError.forbidden(
          `Origin ${origin} is not allowed by CORS. Add it to CLIENT_URL.`,
          { code: 'CORS_BLOCKED' },
        ),
      );
    },
    // Required for the refresh cookie to travel cross-site.
    credentials: true,
  }),
);

/**
 * ⚠ ORDER MATTERS — this block must stay above express.json().
 *
 * Stripe signs the raw request body. Once express.json() parses it, the
 * original bytes are gone and signature verification fails with a confusing
 * "No signatures found matching the expected signature" error.
 */
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

if (!env.isProd) app.use(morgan('dev'));

app.use('/api', generalLimiter);

// ── Health check ────────────────────────────────────────────
// Render pings this to decide whether a deploy succeeded.
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      env: env.NODE_ENV,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    message: 'EventHub API is running',
  });
});

// ── Routes ──────────────────────────────────────────────────
// BE1 ↓
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/notifications', notificationRoutes);
// BE2 ↓
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/reports', reportRoutes);

// ── Error handling — must stay last ─────────────────────────
app.use(notFound);
app.use(errorHandler);

export default app;
