/**
 * Display formatting.
 *
 * Prices from the API are whole rupees — see the pricing note in docs/API.md.
 * There is no division by 100 anywhere on the client; the ×100 conversion for
 * Stripe happens server-side only.
 */

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** 799 → "₹799"  ·  0 → "Free" */
export const formatPrice = (value) =>
  value === 0 || value == null ? 'Free' : rupees.format(value);

/** Always shows the amount, even when zero — for totals and receipts. */
export const formatAmount = (value) => rupees.format(value ?? 0);

/** "2026-08-14T00:00:00Z" → "14 Aug 2026" */
export const formatDate = (value) =>
  new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** "2026-08-14T00:00:00Z" → "Fri, 14 August 2026" */
export const formatDateLong = (value) =>
  new Date(value).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** "18:00" → "6:00 PM" */
export function formatTime(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${period}`;
}

/** Short relative label for event cards: "Tomorrow", "In 3 days", "Past". */
export function relativeDay(value) {
  const target = new Date(value);
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  const days = Math.round((target - today) / 86_400_000);

  if (days < 0) return 'Past';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days < 7) return `In ${days} days`;

  if (days < 30) {
    // Pluralise on the rounded week count, not the day count — 9 days rounds
    // to 2 weeks and must read "In 2 weeks", not "In 2 week".
    const weeks = Math.ceil(days / 7);
    return `In ${weeks} week${weeks === 1 ? '' : 's'}`;
  }

  return formatDate(value);
}

/** Cuts to a whole word rather than mid-syllable. */
export function truncate(text = '', max = 120) {
  if (text.length <= max) return text;
  return `${text.slice(0, text.lastIndexOf(' ', max))}…`;
}

/** Initials for an avatar fallback: "Asha Rao" → "AR" */
export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/**
 * Seat-availability label and severity.
 * Scarcity messaging only kicks in below 20%, so it stays meaningful.
 */
export function seatStatus(available, total) {
  if (available === 0) return { label: 'Sold out', tone: 'danger' };
  const ratio = available / total;
  if (ratio <= 0.1) return { label: `Only ${available} left`, tone: 'danger' };
  if (ratio <= 0.2) return { label: `${available} seats left`, tone: 'warning' };
  return { label: `${available} seats available`, tone: 'success' };
}
