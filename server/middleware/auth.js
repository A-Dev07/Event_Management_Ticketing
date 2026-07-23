import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/token.js';

/**
 * Requires a valid access token. Attaches `req.user`.
 *
 * The user is re-read from the database on every request rather than trusted
 * from the token payload. It costs one indexed lookup, and it means a
 * deactivated or deleted account loses access immediately instead of staying
 * valid until their 15-minute token expires.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Authentication required', { code: 'NO_TOKEN' });
  }

  const payload = verifyAccessToken(header.slice(7));
  const user = await User.findById(payload.sub);

  if (!user) {
    throw ApiError.unauthorized('This account no longer exists', { code: 'USER_GONE' });
  }

  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated', { code: 'ACCOUNT_DISABLED' });
  }

  req.user = user;
  next();
});

/**
 * Restricts a route to specific roles. Use after `protect`:
 *
 *   router.get('/users', protect, requireRole('admin'), listUsers)
 *
 * Admin is deliberately NOT auto-granted every role here — routes that
 * admins should also reach list them explicitly, so the permitted set is
 * always readable at the route definition.
 */
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    const allowed = roles.flat();

    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!allowed.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `This action requires ${allowed.join(' or ')} access`,
          { code: 'INSUFFICIENT_ROLE' },
        ),
      );
    }

    next();
  };

/**
 * Attaches `req.user` when a valid token is present, but never rejects.
 *
 * For endpoints whose response varies by viewer while staying public — an
 * event detail page that also reports whether *you* wishlisted it.
 */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();

  try {
    const payload = verifyAccessToken(header.slice(7));
    const user = await User.findById(payload.sub);
    if (user?.isActive) req.user = user;
  } catch {
    // A bad token on an optional route is treated as "signed out",
    // not as an error.
  }

  next();
});

/**
 * Allows the resource's owner or an admin.
 *
 * @param {(req) => string|undefined} getOwnerId  resolves the owning user id
 */
export const requireOwnerOrAdmin = (getOwnerId) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized('Authentication required'));
  if (req.user.role === 'admin') return next();

  const ownerId = getOwnerId(req);
  if (ownerId && ownerId.toString() === req.user._id.toString()) return next();

  next(ApiError.forbidden('You can only modify your own resources'));
};
