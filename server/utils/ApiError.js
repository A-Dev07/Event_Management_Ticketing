/**
 * Operational error carrying an HTTP status.
 *
 * "Operational" = an expected failure (bad input, missing record, sold out) as
 * opposed to a bug. The error handler reports these to the client verbatim;
 * anything that isn't an ApiError is treated as a bug and its message is
 * hidden in production, since raw exceptions leak stack traces and query text.
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} message      shown to the client
   * @param {object} [options]
   * @param {string} [options.code]     stable machine-readable code, e.g. INSUFFICIENT_SEATS
   * @param {Array}  [options.errors]   field-level validation details
   */
  constructor(statusCode, message, { code, errors } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.isOperational = true;
    if (code) this.code = code;
    if (errors) this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(msg = 'Bad request', opts) { return new ApiError(400, msg, opts); }
  static unauthorized(msg = 'Authentication required', opts) { return new ApiError(401, msg, opts); }
  static forbidden(msg = 'You do not have permission to do that', opts) { return new ApiError(403, msg, opts); }
  static notFound(msg = 'Not found', opts) { return new ApiError(404, msg, opts); }
  static conflict(msg = 'Conflict', opts) { return new ApiError(409, msg, opts); }
  static validation(errors, msg = 'Validation failed') { return new ApiError(422, msg, { code: 'VALIDATION_ERROR', errors }); }
  static tooMany(msg = 'Too many requests') { return new ApiError(429, msg, { code: 'RATE_LIMITED' }); }
  static internal(msg = 'Something went wrong') { return new ApiError(500, msg); }
}
