import PDFDocument from 'pdfkit';
import { generateQrBuffer } from './qr.service.js';

/**
 * PDF e-tickets.
 *
 * Generated on demand and streamed straight to the response rather than
 * stored: no storage cost, no orphaned files when a booking is cancelled, and
 * the ticket always reflects current event details. Regenerating is cheap —
 * a few milliseconds — and there's nothing to keep in sync.
 */

const BRAND = '#7c3aed';
const ACCENT = '#ec4899';
const INK = '#1e1b2e';
const MUTED = '#64748b';

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

function fmtTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
}

const rupees = (n) => `Rs. ${Number(n).toLocaleString('en-IN')}`;

/**
 * Streams a ticket PDF to an Express response.
 *
 * @param {import('express').Response} res
 * @param {object} booking  populated with `event` and `user`
 * @param {string} token    the signed QR token
 */
export async function streamTicketPdf(res, booking, token) {
  const qr = await generateQrBuffer(token, { width: 400 });

  const doc = new PDFDocument({ size: 'A4', margin: 0 });

  /*
   * Headers are set before piping. Once the first chunk is written the
   * response is committed, so an error after that point cannot be turned
   * into a JSON error body — hence the QR is generated first, above.
   */
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="eventhub-${booking.ticketId}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');

  doc.pipe(res);

  const { event, user } = booking;
  const W = doc.page.width;

  // ── Header band ───────────────────────────────────────────
  doc.rect(0, 0, W, 130).fill(BRAND);
  doc.rect(0, 118, W, 12).fill(ACCENT);

  doc.fillColor('#ffffff').fontSize(28).font('Helvetica-Bold').text('EventHub', 50, 40);
  doc.fontSize(11).font('Helvetica').fillColor('#e9d5ff').text('E-TICKET', 50, 76);

  doc.fontSize(10).fillColor('#e9d5ff').text(booking.ticketId, 0, 46, { align: 'right', width: W - 50 });
  doc.fontSize(8).text('TICKET REFERENCE', 0, 62, { align: 'right', width: W - 50 });

  // ── Event title ───────────────────────────────────────────
  let y = 165;
  doc.fillColor(INK).fontSize(22).font('Helvetica-Bold')
    .text(event.title, 50, y, { width: W - 100 });

  y = doc.y + 18;

  // ── Details ───────────────────────────────────────────────
  const rows = [
    ['DATE', fmtDate(event.date)],
    ['TIME', fmtTime(event.time)],
    ['VENUE', event.venue],
    ['LOCATION', event.location],
    ['ATTENDEE', user?.name ?? '—'],
    ['TICKETS', String(booking.quantity)],
  ];

  const colW = (W - 100) / 2;

  rows.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 50 + col * colW;
    const rowY = y + row * 52;

    doc.fontSize(8).font('Helvetica-Bold').fillColor(MUTED).text(label, x, rowY);
    doc.fontSize(12).font('Helvetica').fillColor(INK)
      .text(value, x, rowY + 13, { width: colW - 20, ellipsis: true, height: 28 });
  });

  y += Math.ceil(rows.length / 2) * 52 + 10;

  // ── Amount ────────────────────────────────────────────────
  doc.moveTo(50, y).lineTo(W - 50, y).strokeColor('#e2e8f0').lineWidth(1).stroke();
  y += 18;

  doc.fontSize(8).font('Helvetica-Bold').fillColor(MUTED).text('AMOUNT PAID', 50, y);
  doc.fontSize(18).font('Helvetica-Bold').fillColor(BRAND).text(rupees(booking.totalAmount), 50, y + 13);

  if (booking.discount > 0) {
    doc.fontSize(9).font('Helvetica').fillColor(MUTED)
      .text(`${rupees(booking.subtotal)} less ${rupees(booking.discount)} discount (${booking.couponCode})`, 50, y + 38);
  }

  // ── QR panel ──────────────────────────────────────────────
  const qrSize = 150;
  const qrX = W - 50 - qrSize;
  const qrY = y - 6;

  doc.roundedRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 42, 10)
    .fillAndStroke('#f8fafc', '#e2e8f0');

  doc.image(qr, qrX, qrY, { width: qrSize, height: qrSize });

  doc.fontSize(8).font('Helvetica').fillColor(MUTED)
    .text('Scan at the entrance', qrX - 12, qrY + qrSize + 10, { width: qrSize + 24, align: 'center' });

  y = qrY + qrSize + 55;

  // ── Perforated divider ────────────────────────────────────
  doc.moveTo(50, y).lineTo(W - 50, y).dash(4, { space: 4 }).strokeColor('#cbd5e1').stroke().undash();
  y += 22;

  // ── Notes ─────────────────────────────────────────────────
  doc.fontSize(9).font('Helvetica-Bold').fillColor(INK).text('Before you go', 50, y);
  y += 16;

  const notes = [
    'This QR code is single-use. It stops working after the first scan.',
    'Please arrive at least 20 minutes before the start time.',
    'Carry a photo ID matching the attendee name above.',
    'Screenshots are fine, but the code cannot be shared or reused.',
  ];

  doc.fontSize(9).font('Helvetica').fillColor(MUTED);
  notes.forEach((note) => {
    doc.text(`•  ${note}`, 50, y, { width: W - 100 });
    y += 15;
  });

  // ── Footer ────────────────────────────────────────────────
  const footerY = doc.page.height - 60;
  doc.moveTo(50, footerY - 14).lineTo(W - 50, footerY - 14).strokeColor('#e2e8f0').stroke();

  doc.fontSize(8).fillColor(MUTED)
    .text(`Booked on ${fmtDate(booking.createdAt)}  ·  Ref ${booking.ticketId}`, 50, footerY)
    .text('EventHub  ·  hello@eventhub.test', 50, footerY, { align: 'right', width: W - 100 });

  doc.end();
}
