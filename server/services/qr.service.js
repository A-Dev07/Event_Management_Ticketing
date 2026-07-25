import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../config/env.js';

/**
 * QR ticket tokens.
 *
 * The QR encodes an HMAC-signed token, never a raw booking id.
 *
 * Encoding the id alone would make tickets trivially forgeable: ObjectIds are
 * partly a timestamp plus a counter, so anyone holding one valid ticket could
 * guess neighbouring ids and walk in. A signature means a token is only valid
 * if this server minted it, and TICKET_SECRET never leaves the server.
 *
 * The token proves *authenticity*, not *state* — whether a ticket is still
 * valid (confirmed, not already scanned) is always a database read.
 */

const SEPARATOR = '.';

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function sign(payload) {
  return crypto.createHmac('sha256', env.TICKET_SECRET).update(payload).digest('base64url');
}

/**
 * Mints the token embedded in a booking's QR code.
 *
 * @param {{_id: any, ticketId: string, event: any}} booking
 * @returns {string} an opaque, URL-safe token
 */
export function generateTicketToken(booking) {
  const eventId = booking.event?._id ?? booking.event;
  // The event id is included so a token can't be replayed against a
  // different event even if ids were ever reused across environments.
  const payload = [booking._id.toString(), booking.ticketId, eventId.toString()].join(':');
  return `${b64url(payload)}${SEPARATOR}${sign(payload)}`;
}

/**
 * Verifies a scanned token.
 *
 * @returns {{valid: true, bookingId: string, ticketId: string, eventId: string}
 *          | {valid: false, reason: string}}
 */
export function verifyTicketToken(token) {
  if (typeof token !== 'string' || !token.includes(SEPARATOR)) {
    return { valid: false, reason: 'Malformed ticket' };
  }

  const idx = token.lastIndexOf(SEPARATOR);
  const encodedPayload = token.slice(0, idx);
  const providedSig = token.slice(idx + 1);

  let payload;
  try {
    payload = Buffer.from(encodedPayload, 'base64url').toString('utf8');
  } catch {
    return { valid: false, reason: 'Malformed ticket' };
  }

  const expectedSig = sign(payload);

  /*
   * Constant-time comparison.
   *
   * A plain `===` short-circuits on the first differing byte, so response
   * timing leaks how much of a guessed signature was correct — enough to
   * forge one byte at a time given enough attempts.
   */
  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Invalid or tampered ticket' };
  }

  const [bookingId, ticketId, eventId] = payload.split(':');
  if (!bookingId || !ticketId || !eventId) {
    return { valid: false, reason: 'Malformed ticket' };
  }

  return { valid: true, bookingId, ticketId, eventId };
}

/** PNG buffer of the QR — used for PDF embedding and email attachments. */
export function generateQrBuffer(token, { width = 320 } = {}) {
  return QRCode.toBuffer(token, {
    type: 'png',
    width,
    margin: 1,
    // High error correction: a ticket that's been folded in a pocket or is
    // being scanned off a cracked phone screen still reads.
    errorCorrectionLevel: 'H',
    color: { dark: '#1e1b2e', light: '#ffffff' },
  });
}

/** Data URL of the QR — for rendering directly in the browser. */
export function generateQrDataUrl(token, { width = 320 } = {}) {
  return QRCode.toDataURL(token, {
    width,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: '#1e1b2e', light: '#ffffff' },
  });
}
