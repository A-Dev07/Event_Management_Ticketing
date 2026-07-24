import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/ApiResponse.js';
import {
  issueTokens,
  clearRefreshCookie,
  verifyRefreshToken,
  signAccessToken,
} from '../utils/token.js';
import {
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
} from '../services/mail.service.js';

/**
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  // Checked explicitly rather than relying on the unique index, so the
  // message is "email already registered" instead of a raw duplicate-key error.
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists', {
      code: 'EMAIL_TAKEN',
      errors: [{ field: 'email', message: 'Already registered' }],
    });
  }

  const user = await User.create({ name, email, password, phone, role });

  const accessToken = issueTokens(res, user);

  // Fire-and-forget: a mail outage must not fail a successful signup.
  sendWelcomeEmail(user).catch(() => {});

  return created(res, { user: user.toJSON(), accessToken }, 'Registration successful');
});

/**
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');

  /*
   * One message for both "no such email" and "wrong password".
   *
   * Distinguishing them turns this endpoint into an account-enumeration
   * oracle: an attacker can discover which addresses are registered and
   * target them elsewhere.
   */
  const invalid = ApiError.unauthorized('Invalid email or password', {
    code: 'INVALID_CREDENTIALS',
  });

  if (!user) throw invalid;
  if (!(await user.comparePassword(password))) throw invalid;

  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated. Contact support.', {
      code: 'ACCOUNT_DISABLED',
    });
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const accessToken = issueTokens(res, user);

  return ok(res, { user: user.toJSON(), accessToken }, 'Login successful');
});

/**
 * POST /api/auth/refresh
 *
 * Trades the httpOnly refresh cookie for a new access token. This is what
 * restores a session after a page reload, since the access token only ever
 * lives in browser memory.
 */
export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;

  if (!token) {
    throw ApiError.unauthorized('No refresh token provided', { code: 'NO_REFRESH_TOKEN' });
  }

  const payload = verifyRefreshToken(token);
  const user = await User.findById(payload.sub);

  if (!user || !user.isActive) {
    clearRefreshCookie(res);
    throw ApiError.unauthorized('Session is no longer valid', { code: 'SESSION_INVALID' });
  }

  /*
   * The version check is what makes logout and password changes actually
   * end a session. Without it, a stolen refresh token stays usable for its
   * full 7 days no matter what the user does.
   */
  if (payload.tokenVersion !== user.tokenVersion) {
    clearRefreshCookie(res);
    throw ApiError.unauthorized('Session has expired, please log in again', {
      code: 'SESSION_REVOKED',
    });
  }

  return ok(res, { accessToken: signAccessToken(user) }, 'Token refreshed');
});

/**
 * POST /api/auth/logout
 *
 * Increments tokenVersion, which invalidates every refresh token for this
 * account — so logging out on one device signs out all of them.
 */
export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;

  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      await User.findByIdAndUpdate(payload.sub, { $inc: { tokenVersion: 1 } });
    } catch {
      // Already expired or malformed — nothing to revoke. Still clear the cookie.
    }
  }

  clearRefreshCookie(res);
  return ok(res, null, 'Logged out successfully');
});

/**
 * GET /api/auth/me
 */
export const me = asyncHandler(async (req, res) => {
  return ok(res, { user: req.user.toJSON() });
});

/**
 * POST /api/auth/forgot-password
 *
 * Always reports success, even for an unknown address — otherwise the
 * response reveals which emails have accounts.
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const generic = 'If an account exists for that email, a reset link has been sent.';

  const user = await User.findOne({ email });
  if (!user || !user.isActive) return ok(res, null, generic);

  const rawToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const result = await sendPasswordResetEmail(user, rawToken);

  /*
   * If the email genuinely failed to send, clear the token rather than
   * leaving a valid reset credential stranded on the account.
   */
  if (!result.sent && !result.stubbed) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save({ validateBeforeSave: false });
    throw ApiError.internal('Could not send the reset email. Please try again later.');
  }

  return ok(res, null, generic);
});

/**
 * POST /api/auth/reset-password
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  const user = await User.findOne({
    resetPasswordToken: User.hashResetToken(token),
    resetPasswordExpires: { $gt: Date.now() },
  }).select('+resetPasswordToken +resetPasswordExpires');

  if (!user) {
    throw ApiError.badRequest('This reset link is invalid or has expired', {
      code: 'INVALID_RESET_TOKEN',
    });
  }

  user.password = password; // pre-save hook hashes it and bumps tokenVersion
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  sendPasswordChangedEmail(user).catch(() => {});

  // Every old session is now invalid; make the client log in again.
  clearRefreshCookie(res);

  return ok(res, null, 'Password reset successfully. Please log in.');
});
