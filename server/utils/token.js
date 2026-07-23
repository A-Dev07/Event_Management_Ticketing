import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * JWT minting and verification.
 *
 * Two token types with separate secrets:
 *
 *  • access  — 15 min, sent as a Bearer header, held only in browser memory.
 *              Carries the role so RBAC needs no database round-trip.
 *  • refresh — 7 days, httpOnly cookie, only ever sent to /api/auth.
 *              Carries tokenVersion so logout can invalidate it server-side.
 *
 * Separate secrets matter: with one shared secret an access token would be
 * accepted as a refresh token, turning a 15-minute credential into a
 * 7-day one.
 */

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, type: 'access' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES },
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), tokenVersion: user.tokenVersion, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES },
  );
}

/**
 * Verification throws on an invalid or expired token; the central error
 * handler maps JsonWebTokenError/TokenExpiredError to a 401.
 *
 * The `type` check blocks token confusion even if the secrets were ever
 * misconfigured to match.
 */
export function verifyAccessToken(token) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (payload.type !== 'access') throw new jwt.JsonWebTokenError('Wrong token type');
  return payload;
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
  if (payload.type !== 'refresh') throw new jwt.JsonWebTokenError('Wrong token type');
  return payload;
}

/** Issues both tokens and sets the refresh cookie. */
export function issueTokens(res, user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  res.cookie('refreshToken', refreshToken, env.cookie);
  return accessToken;
}

/**
 * Clears the refresh cookie.
 *
 * The options must match those used when setting it — browsers ignore a
 * clear whose path/sameSite/secure differ, leaving the cookie in place.
 */
export function clearRefreshCookie(res) {
  const { maxAge, ...options } = env.cookie;
  res.clearCookie('refreshToken', options);
}
