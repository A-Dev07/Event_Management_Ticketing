import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/** 404 handler — mounted after all routes. */
export function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central error handler.
 *
 * Translates the error types we actually throw (Zod, Mongoose, Multer, JWT)
 * into the envelope from docs/API.md. Unknown errors are logged in full but
 * reported to the client as a generic 500 in production — raw messages leak
 * stack traces, file paths and query internals.
 *
 * Must be the LAST app.use() and must keep all four arguments, or Express
 * treats it as ordinary middleware and never calls it.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  let code = err.code;
  /*
   * Seeded from the error itself so field-level details survive.
   *
   * Every ApiError.conflict(..., { errors }) — duplicate email, insufficient
   * seats, wrong password — carries an `errors` array that the frontend uses
   * to highlight the offending input. Leaving this undefined and only filling
   * it in the Zod/Mongoose branches below silently dropped all of them.
   */
  let errors = err.errors;

  // ── Zod: request body/query failed validation ──────────────
  if (err instanceof ZodError) {
    statusCode = 422;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    errors = err.issues.map((i) => ({
      field: i.path.join('.') || '(root)',
      message: i.message,
    }));
  }

  // ── Mongoose: schema validation ────────────────────────────
  else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // ── Mongoose: malformed ObjectId ───────────────────────────
  // Without this, /events/not-an-id returns a 500 instead of a 404.
  else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    code = 'INVALID_ID';
  }

  // ── MongoDB: unique index violation ────────────────────────
  else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `That ${field} is already in use`;
    code = 'DUPLICATE_KEY';
    errors = [{ field, message }];
  }

  // ── JWT ────────────────────────────────────────────────────
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
    code = 'INVALID_TOKEN';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
    // The frontend interceptor keys off this exact code to trigger a refresh.
    code = 'TOKEN_EXPIRED';
  }

  // ── Multer ─────────────────────────────────────────────────
  else if (err.name === 'MulterError') {
    statusCode = 400;
    code = err.code;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `File too large — maximum ${env.MAX_FILE_SIZE_MB}MB`
        : `Upload failed: ${err.message}`;
  }

  const isUnexpected = !err.isOperational && statusCode >= 500;

  if (isUnexpected) {
    console.error('\n✖ Unhandled error');
    console.error(`  ${req.method} ${req.originalUrl}`);
    console.error(err.stack || err);
    if (env.isProd) message = 'Something went wrong';
  }

  const body = { success: false, message };
  if (code) body.code = code;
  if (errors) body.errors = errors;
  // Stack traces are a development affordance only.
  if (!env.isProd && isUnexpected) body.stack = err.stack;

  res.status(statusCode).json(body);
}
