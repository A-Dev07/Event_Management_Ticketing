import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

/**
 * Transactional email.
 *
 * When SMTP is unconfigured this logs the message to the console instead of
 * sending, so the whole auth flow — including password reset links — is
 * testable without an email provider. The boot banner shows `mail:stub`
 * when that's the case.
 */

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // 465 is implicit TLS; 587 upgrades via STARTTLS.
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });

  return transporter;
}

/**
 * Sends an email, or logs it in stub mode.
 *
 * Never throws. A failed welcome email must not fail the registration that
 * triggered it — the account exists, and the user is already signed in.
 *
 * @returns {Promise<{sent: boolean, stubbed?: boolean, error?: string}>}
 */
export async function sendMail({ to, subject, html, text, attachments }) {
  if (!env.mailEnabled) {
    console.log('\n  ── EMAIL (stub — SMTP not configured) ──');
    console.log(`  To:      ${to}`);
    console.log(`  Subject: ${subject}`);
    // Strip tags so a reset link is readable in the terminal.
    console.log(`  ${(text || html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500)}`);
    console.log('  ────────────────────────────────────────\n');
    return { sent: false, stubbed: true };
  }

  try {
    await getTransporter().sendMail({ from: env.MAIL_FROM, to, subject, html, text, attachments });
    return { sent: true };
  } catch (err) {
    console.error(`✖ Email to ${to} failed: ${err.message}`);
    return { sent: false, error: err.message };
  }
}

// ── Templates ───────────────────────────────────────────────

const shell = (heading, body) => `
  <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1e293b">
    <div style="background:linear-gradient(135deg,#7c3aed,#ec4899);padding:24px;border-radius:16px 16px 0 0">
      <h1 style="margin:0;color:#fff;font-size:22px">EventHub</h1>
    </div>
    <div style="background:#fff;border:1px solid #e2e8f0;border-top:none;padding:28px;border-radius:0 0 16px 16px">
      <h2 style="margin:0 0 14px;font-size:18px">${heading}</h2>
      ${body}
    </div>
    <p style="text-align:center;color:#94a3b8;font-size:12px;margin-top:18px">
      © ${new Date().getFullYear()} EventHub
    </p>
  </div>
`;

const button = (href, label) => `
  <a href="${href}" style="display:inline-block;background:#7c3aed;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:500">
    ${label}
  </a>
`;

export function sendWelcomeEmail(user) {
  return sendMail({
    to: user.email,
    subject: 'Welcome to EventHub',
    text: `Hi ${user.name}, welcome to EventHub. Browse events at ${env.allowedOrigins[0]}/events`,
    html: shell(
      `Welcome, ${user.name}`,
      `<p style="color:#475569;line-height:1.6">Your account is ready. Discover events near you and book in a couple of taps.</p>
       <p style="margin:22px 0">${button(`${env.allowedOrigins[0]}/events`, 'Browse events')}</p>`,
    ),
  });
}

export function sendPasswordResetEmail(user, rawToken) {
  const url = `${env.allowedOrigins[0]}/reset-password/${rawToken}`;

  return sendMail({
    to: user.email,
    subject: 'Reset your EventHub password',
    text: `Reset your password using this link (valid for 30 minutes): ${url}`,
    html: shell(
      'Reset your password',
      `<p style="color:#475569;line-height:1.6">
         Click below to choose a new password. This link expires in <strong>30 minutes</strong>.
       </p>
       <p style="margin:22px 0">${button(url, 'Reset password')}</p>
       <p style="color:#94a3b8;font-size:13px;line-height:1.6">
         Didn't request this? You can safely ignore this email — your password won't change.
       </p>`,
    ),
  });
}

/**
 * Booking confirmation with the QR ticket.
 *
 * The QR is attached with a `cid:` reference rather than a data URI, because
 * Gmail and Outlook both strip base64 images from HTML mail — the ticket
 * would simply not appear. A `cid` attachment renders reliably in every
 * major client.
 *
 * @param {object} booking populated with `event`
 * @param {object} user
 * @param {Buffer} qrBuffer PNG of the signed token
 */
export function sendBookingConfirmationEmail(booking, user, qrBuffer) {
  const event = booking.event;
  const when = new Date(event.date).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const ticketUrl = `${env.allowedOrigins[0]}/dashboard/tickets`;

  const detail = (label, value) => `
    <tr>
      <td style="padding:6px 0;color:#64748b;font-size:13px">${label}</td>
      <td style="padding:6px 0;color:#1e293b;font-size:13px;font-weight:500;text-align:right">${value}</td>
    </tr>`;

  return sendMail({
    to: user.email,
    subject: `Your ticket for ${event.title}`,
    text:
      `Booking confirmed — ${event.title}\n` +
      `Ticket: ${booking.ticketId}\n` +
      `Date: ${when} at ${event.time}\n` +
      `Venue: ${event.venue}, ${event.location}\n` +
      `Tickets: ${booking.quantity}\n` +
      `Paid: Rs. ${booking.totalAmount}\n\n` +
      `Show the QR code attached to this email at the entrance.\n` +
      `You can also download the PDF from ${ticketUrl}`,
    html: shell(
      'You’re going!',
      `<p style="color:#475569;line-height:1.6;margin:0 0 18px">
         Your booking for <strong>${event.title}</strong> is confirmed.
         Show the QR code below at the entrance.
       </p>

       <div style="text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px;margin:0 0 20px">
         <img src="cid:ticket-qr" alt="Your ticket QR code" width="200" height="200" style="display:block;margin:0 auto" />
         <p style="margin:12px 0 0;font-family:monospace;font-size:15px;letter-spacing:1px;color:#1e293b">
           ${booking.ticketId}
         </p>
       </div>

       <table style="width:100%;border-collapse:collapse;margin:0 0 20px">
         ${detail('Date', when)}
         ${detail('Time', event.time)}
         ${detail('Venue', event.venue)}
         ${detail('Location', event.location)}
         ${detail('Tickets', booking.quantity)}
         ${detail('Paid', `Rs. ${booking.totalAmount.toLocaleString('en-IN')}`)}
       </table>

       <p style="margin:0 0 20px">${button(ticketUrl, 'View my tickets')}</p>

       <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0">
         This QR code is single-use and stops working after the first scan —
         please don’t share it. Arrive 20 minutes early and bring photo ID.
       </p>`,
    ),
    attachments: qrBuffer
      ? [{ filename: `ticket-${booking.ticketId}.png`, content: qrBuffer, cid: 'ticket-qr' }]
      : undefined,
  });
}

export function sendPasswordChangedEmail(user) {
  return sendMail({
    to: user.email,
    subject: 'Your EventHub password was changed',
    text: 'Your password was just changed. If this wasn\'t you, reset it immediately.',
    html: shell(
      'Password changed',
      `<p style="color:#475569;line-height:1.6">
         Your password was changed and you've been signed out on all devices.
       </p>
       <p style="color:#475569;line-height:1.6">
         If this wasn't you, reset your password immediately.
       </p>
       <p style="margin:22px 0">${button(`${env.allowedOrigins[0]}/forgot-password`, 'Reset password')}</p>`,
    ),
  });
}
