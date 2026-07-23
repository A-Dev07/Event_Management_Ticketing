/**
 * Wraps an async route handler so rejected promises reach Express's error
 * middleware.
 *
 * Express 4 does not catch async errors: a `throw` inside an async handler
 * becomes an unhandled rejection and the request hangs until it times out.
 * Every async controller must be wrapped:
 *
 *   router.get('/', asyncHandler(async (req, res) => { ... }))
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
