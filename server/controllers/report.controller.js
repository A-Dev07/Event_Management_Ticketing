import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/ApiResponse.js';

const oid = (v) => new mongoose.Types.ObjectId(v);

/**
 * Analytics.
 *
 * Everything here is computed with aggregation pipelines rather than by
 * loading documents and summing in JavaScript. Revenue over a year of
 * bookings would otherwise mean pulling every row into memory on each
 * dashboard load.
 *
 * Only `confirmed` bookings count toward revenue — pending holds haven't been
 * paid for and cancelled ones have been refunded, so including either would
 * overstate takings.
 */

/** Parses ?from / ?to into a date filter, defaulting to the last 12 months. */
function dateRange(query) {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from
    ? new Date(query.from)
    : new Date(new Date().setFullYear(to.getFullYear() - 1));

  // Include the whole final day rather than cutting off at midnight.
  to.setHours(23, 59, 59, 999);
  return { from, to };
}

const MONTH_GROUP = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };

/**
 * GET /api/reports/organizer   (organizer | admin)
 */
export const organizerReport = asyncHandler(async (req, res) => {
  const { from, to } = dateRange(req.query);
  const organizerId = req.user._id;

  const myEvents = await Event.find({ organizer: organizerId }).select('_id').lean();
  const eventIds = myEvents.map((e) => e._id);

  // Nothing to report on yet — return zeroed shapes so the dashboard renders
  // empty states instead of crashing on undefined.
  if (eventIds.length === 0) {
    return ok(res, {
      totals: { revenue: 0, ticketsSold: 0, events: 0, avgRating: 0, bookings: 0, checkedIn: 0 },
      monthlySales: [],
      topEvents: [],
      statusBreakdown: {},
      categoryBreakdown: [],
    });
  }

  const paidMatch = {
    event: { $in: eventIds },
    bookingStatus: 'confirmed',
    paymentStatus: 'paid',
    createdAt: { $gte: from, $lte: to },
  };

  const [totals, monthlySales, topEvents, statusRows, categoryRows, eventStats] = await Promise.all([
    Booking.aggregate([
      { $match: paidMatch },
      {
        $group: {
          _id: null,
          revenue: { $sum: '$totalAmount' },
          ticketsSold: { $sum: '$quantity' },
          bookings: { $sum: 1 },
          checkedIn: { $sum: { $cond: ['$checkedIn', '$quantity', 0] } },
        },
      },
    ]),

    Booking.aggregate([
      { $match: paidMatch },
      {
        $group: {
          _id: MONTH_GROUP,
          revenue: { $sum: '$totalAmount' },
          tickets: { $sum: '$quantity' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: '$_id', revenue: 1, tickets: 1, bookings: 1 } },
    ]),

    Booking.aggregate([
      { $match: paidMatch },
      {
        $group: {
          _id: '$event',
          tickets: { $sum: '$quantity' },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      {
        $project: {
          _id: 1, tickets: 1, revenue: 1,
          title: '$event.title', slug: '$event.slug', image: '$event.image',
          totalSeats: '$event.totalSeats', availableSeats: '$event.availableSeats',
        },
      },
    ]),

    // All statuses, so cancellations are visible alongside sales.
    Booking.aggregate([
      { $match: { event: { $in: eventIds }, createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: '$bookingStatus', count: { $sum: 1 } } },
    ]),

    Booking.aggregate([
      { $match: paidMatch },
      { $lookup: { from: 'events', localField: 'event', foreignField: '_id', as: 'ev' } },
      { $unwind: '$ev' },
      { $lookup: { from: 'categories', localField: 'ev.category', foreignField: '_id', as: 'cat' } },
      { $unwind: '$cat' },
      {
        $group: {
          _id: '$cat.name',
          revenue: { $sum: '$totalAmount' },
          tickets: { $sum: '$quantity' },
        },
      },
      { $sort: { revenue: -1 } },
      { $project: { _id: 0, category: '$_id', revenue: 1, tickets: 1 } },
    ]),

    Event.aggregate([
      { $match: { organizer: organizerId } },
      {
        $group: {
          _id: null,
          events: { $sum: 1 },
          // Averaging only over events that actually have ratings, so a
          // catalogue of unrated events doesn't drag the score to zero.
          avgRating: { $avg: { $cond: [{ $gt: ['$reviewCount', 0] }, '$avgRating', null] } },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const t = totals[0] ?? { revenue: 0, ticketsSold: 0, bookings: 0, checkedIn: 0 };
  const e = eventStats[0] ?? { events: 0, avgRating: 0, approved: 0, pending: 0 };

  return ok(res, {
    totals: {
      revenue: t.revenue,
      ticketsSold: t.ticketsSold,
      bookings: t.bookings,
      checkedIn: t.checkedIn,
      events: e.events,
      approvedEvents: e.approved,
      pendingEvents: e.pending,
      avgRating: Number((e.avgRating ?? 0).toFixed(2)),
    },
    monthlySales,
    topEvents,
    statusBreakdown: Object.fromEntries(statusRows.map((r) => [r._id, r.count])),
    categoryBreakdown: categoryRows,
    range: { from, to },
  });
});

/**
 * GET /api/reports/admin   (admin)
 */
export const adminReport = asyncHandler(async (req, res) => {
  const { from, to } = dateRange(req.query);

  const paidMatch = {
    bookingStatus: 'confirmed',
    paymentStatus: 'paid',
    createdAt: { $gte: from, $lte: to },
  };

  const [totals, monthlySales, userGrowth, topEvents, statusRows, categoryRows, counts, refunds] =
    await Promise.all([
      Booking.aggregate([
        { $match: paidMatch },
        {
          $group: {
            _id: null,
            revenue: { $sum: '$totalAmount' },
            ticketsSold: { $sum: '$quantity' },
            bookings: { $sum: 1 },
          },
        },
      ]),

      Booking.aggregate([
        { $match: paidMatch },
        {
          $group: {
            _id: MONTH_GROUP,
            revenue: { $sum: '$totalAmount' },
            tickets: { $sum: '$quantity' },
            bookings: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: '$_id', revenue: 1, tickets: 1, bookings: 1 } },
      ]),

      User.aggregate([
        { $match: { createdAt: { $gte: from, $lte: to } } },
        { $group: { _id: MONTH_GROUP, users: { $sum: 1 } } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: '$_id', users: 1 } },
      ]),

      Booking.aggregate([
        { $match: paidMatch },
        { $group: { _id: '$event', tickets: { $sum: '$quantity' }, revenue: { $sum: '$totalAmount' } } },
        { $sort: { revenue: -1 } },
        { $limit: 8 },
        { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
        { $unwind: '$event' },
        {
          $project: {
            _id: 1, tickets: 1, revenue: 1,
            title: '$event.title', slug: '$event.slug', image: '$event.image',
          },
        },
      ]),

      Booking.aggregate([
        { $match: { createdAt: { $gte: from, $lte: to } } },
        { $group: { _id: '$bookingStatus', count: { $sum: 1 } } },
      ]),

      Booking.aggregate([
        { $match: paidMatch },
        { $lookup: { from: 'events', localField: 'event', foreignField: '_id', as: 'ev' } },
        { $unwind: '$ev' },
        { $lookup: { from: 'categories', localField: 'ev.category', foreignField: '_id', as: 'cat' } },
        { $unwind: '$cat' },
        { $group: { _id: '$cat.name', revenue: { $sum: '$totalAmount' }, tickets: { $sum: '$quantity' } } },
        { $sort: { revenue: -1 } },
        { $project: { _id: 0, category: '$_id', revenue: 1, tickets: 1 } },
      ]),

      Promise.all([
        User.countDocuments(),
        User.countDocuments({ role: 'organizer' }),
        User.countDocuments({ role: 'user' }),
        Event.countDocuments(),
        Event.countDocuments({ status: 'pending' }),
        Event.countDocuments({ status: 'approved' }),
      ]),

      Payment.aggregate([
        { $match: { status: 'refunded' } },
        { $group: { _id: null, amount: { $sum: '$refundedAmount' }, count: { $sum: 1 } } },
      ]),
    ]);

  const t = totals[0] ?? { revenue: 0, ticketsSold: 0, bookings: 0 };
  const [users, organizers, attendees, events, pendingEvents, approvedEvents] = counts;
  const r = refunds[0] ?? { amount: 0, count: 0 };

  return ok(res, {
    totals: {
      revenue: t.revenue,
      ticketsSold: t.ticketsSold,
      bookings: t.bookings,
      users,
      organizers,
      attendees,
      events,
      pendingEvents,
      approvedEvents,
      refundedAmount: r.amount,
      refundCount: r.count,
      // What the platform actually keeps.
      netRevenue: t.revenue - r.amount,
    },
    monthlySales,
    userGrowth,
    topEvents,
    bookingsByStatus: Object.fromEntries(statusRows.map((s) => [s._id, s.count])),
    revenueByCategory: categoryRows,
    range: { from, to },
  });
});

/**
 * GET /api/reports/export?type=bookings&format=csv   (organizer | admin)
 *
 * Streams CSV. Organizers only ever see their own events' data.
 */
export const exportReport = asyncHandler(async (req, res) => {
  const { type = 'bookings' } = req.query;
  const isAdmin = req.user.role === 'admin';

  let rows = [];
  let headers = [];
  let filename = `eventhub-${type}`;

  if (type === 'bookings') {
    const filter = { bookingStatus: 'confirmed' };

    if (!isAdmin) {
      const mine = await Event.find({ organizer: req.user._id }).select('_id').lean();
      filter.event = { $in: mine.map((e) => e._id) };
    }

    const bookings = await Booking.find(filter)
      .populate('event', 'title date venue location')
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    headers = ['Ticket ID', 'Event', 'Event Date', 'Venue', 'Attendee', 'Email', 'Phone', 'Qty', 'Amount', 'Payment', 'Checked In', 'Booked On'];
    rows = bookings.map((b) => [
      b.ticketId,
      b.event?.title ?? '',
      b.event?.date ? new Date(b.event.date).toISOString().slice(0, 10) : '',
      `${b.event?.venue ?? ''}, ${b.event?.location ?? ''}`,
      b.user?.name ?? '',
      b.user?.email ?? '',
      b.user?.phone ?? '',
      b.quantity,
      b.totalAmount,
      b.paymentStatus,
      b.checkedIn ? 'Yes' : 'No',
      new Date(b.createdAt).toISOString().slice(0, 10),
    ]);
  } else if (type === 'events') {
    const filter = isAdmin ? {} : { organizer: req.user._id };

    const events = await Event.find(filter)
      .populate('category', 'name')
      .populate('organizer', 'name email')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    headers = ['Title', 'Category', 'Organizer', 'Date', 'Venue', 'Location', 'Price', 'Total Seats', 'Sold', 'Status'];
    rows = events.map((e) => [
      e.title,
      e.category?.name ?? '',
      e.organizer?.name ?? '',
      new Date(e.date).toISOString().slice(0, 10),
      e.venue,
      e.location,
      e.price,
      e.totalSeats,
      e.totalSeats - e.availableSeats,
      e.status,
    ]);
  } else if (type === 'payments') {
    if (!isAdmin) throw ApiError.forbidden('Only admins can export payments');

    const payments = await Payment.find()
      .populate('user', 'name email')
      .populate('event', 'title')
      .populate('booking', 'ticketId')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    headers = ['Date', 'Ticket ID', 'Event', 'Customer', 'Email', 'Amount', 'Refunded', 'Status', 'Stripe Intent'];
    rows = payments.map((p) => [
      new Date(p.createdAt).toISOString().slice(0, 10),
      p.booking?.ticketId ?? '',
      p.event?.title ?? '',
      p.user?.name ?? '',
      p.user?.email ?? '',
      p.amount,
      p.refundedAmount ?? 0,
      p.status,
      p.stripePaymentIntentId ?? '',
    ]);
  } else {
    throw ApiError.badRequest('Unknown export type. Use bookings, events or payments.');
  }

  const csv = toCsv(headers, rows);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}-${Date.now()}.csv"`);
  // BOM so Excel opens UTF-8 correctly instead of mangling non-ASCII names.
  return res.send(`﻿${csv}`);
});

/**
 * Serialises rows to CSV.
 *
 * Values starting with =, +, - or @ are prefixed with a quote. Without it,
 * a name like "=cmd|'/c calc'!A1" is executed as a formula when the file is
 * opened in Excel — CSV injection, and the data here is user-supplied.
 */
function toCsv(headers, rows) {
  const escape = (value) => {
    let s = String(value ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  return [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
}
