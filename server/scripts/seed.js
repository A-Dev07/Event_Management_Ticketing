/**
 * Database seed — demo accounts, categories and sample events.
 *
 *   npm run seed            add/refresh demo data
 *   npm run seed -- --wipe  delete everything first
 *
 * Idempotent: running it repeatedly won't create duplicates.
 */
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Event from '../models/Event.js';
import Coupon from '../models/Coupon.js';
import Booking from '../models/Booking.js';

const WIPE = process.argv.includes('--wipe');

const DEMO_USERS = [
  { name: 'Admin User', email: 'admin@eventhub.test', password: 'Admin@123', phone: '9000000001', role: 'admin' },
  { name: 'Live Events Co', email: 'organizer@eventhub.test', password: 'Organizer@123', phone: '9000000002', role: 'organizer' },
  { name: 'Asha Rao', email: 'user@eventhub.test', password: 'User@123', phone: '9000000003', role: 'user' },
];

const CATEGORIES = [
  { name: 'Music', icon: 'FiMusic', color: 'from-purple-500 to-pink-500', description: 'Concerts, gigs and live sets' },
  { name: 'Sports', icon: 'FiActivity', color: 'from-green-500 to-emerald-500', description: 'Matches, marathons and tournaments' },
  { name: 'Technology', icon: 'FiCpu', color: 'from-blue-500 to-cyan-500', description: 'Tech talks, launches and meetups' },
  { name: 'Education', icon: 'FiBookOpen', color: 'from-amber-500 to-orange-500', description: 'Courses, lectures and seminars' },
  { name: 'Business', icon: 'FiBriefcase', color: 'from-slate-500 to-gray-600', description: 'Networking and industry events' },
  { name: 'Food', icon: 'FiCoffee', color: 'from-red-500 to-rose-500', description: 'Tastings, pop-ups and food festivals' },
  { name: 'Gaming', icon: 'FiMonitor', color: 'from-violet-500 to-purple-600', description: 'Esports and gaming conventions' },
  { name: 'Workshop', icon: 'FiTool', color: 'from-teal-500 to-cyan-600', description: 'Hands-on learning sessions' },
  { name: 'Festival', icon: 'FiSun', color: 'from-yellow-400 to-orange-500', description: 'Multi-day celebrations' },
  { name: 'Comedy', icon: 'FiSmile', color: 'from-pink-500 to-rose-500', description: 'Stand-up and improv nights' },
  { name: 'Movies', icon: 'FiFilm', color: 'from-indigo-500 to-blue-600', description: 'Screenings and premieres' },
  { name: 'Startup', icon: 'FiTrendingUp', color: 'from-emerald-500 to-teal-600', description: 'Pitch nights and demo days' },
  { name: 'Hackathon', icon: 'FiCode', color: 'from-fuchsia-500 to-purple-600', description: 'Build sprints and code jams' },
  { name: 'Conference', icon: 'FiUsers', color: 'from-sky-500 to-blue-600', description: 'Large-scale industry gatherings' },
];

/** Days from now → a Date, so seeded events are always upcoming. */
const inDays = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const EVENTS = [
  { title: 'Sunburn Arena — Night One', category: 'Music', location: 'Pune', venue: 'Phoenix Mall Grounds', lat: 18.5604, lng: 73.9089, days: 14, time: '18:00', price: 799, totalSeats: 500, featured: true,
    description: 'An open-air electronic set with a full production rig, three stages and food trucks running until midnight. Doors open an hour before the first act.' },
  { title: 'React India Conference 2026', category: 'Technology', location: 'Bengaluru', venue: 'KTPO Convention Centre', lat: 12.9698, lng: 77.7500, days: 30, time: '09:30', price: 2499, totalSeats: 300, featured: true,
    description: 'Two days of deep-dive talks on React 19, server components and modern frontend architecture, with hands-on workshops from core contributors.' },
  { title: 'Weekend Food Carnival', category: 'Food', location: 'Mumbai', venue: 'Jio World Garden', lat: 19.0630, lng: 72.8686, days: 7, time: '12:00', price: 0, totalSeats: 1000,
    description: 'Free-entry street food carnival with more than sixty stalls, live cooking demonstrations and a dessert alley. Pay only for what you eat.' },
  { title: 'Startup Pitch Night', category: 'Startup', location: 'Delhi', venue: 'WeWork Connaught Place', lat: 28.6304, lng: 77.2177, days: 10, time: '17:00', price: 299, totalSeats: 120,
    description: 'Ten early-stage founders pitch to a panel of angel investors, followed by open networking. Bring a deck if you want a slot on the waiting list.' },
  { title: 'Stand-Up: Unfiltered', category: 'Comedy', location: 'Bengaluru', venue: 'The Comedy Theatre', lat: 12.9352, lng: 77.6245, days: 5, time: '20:00', price: 599, totalSeats: 180, featured: true,
    description: 'A ninety-minute set of brand new material being tested before a national tour. Strictly no phones, and expect a fair amount of crowd work.' },
  { title: '48-Hour Build Sprint', category: 'Hackathon', location: 'Hyderabad', venue: 'T-Hub', lat: 17.4435, lng: 78.3479, days: 21, time: '10:00', price: 0, totalSeats: 250,
    description: 'Teams of up to four build and ship a working product in forty-eight hours. Mentors on site throughout, hardware provided, prizes for three categories.' },
  { title: 'Marathon City Run', category: 'Sports', location: 'Chennai', venue: 'Marina Beach Road', lat: 13.0500, lng: 80.2824, days: 45, time: '05:30', price: 450, totalSeats: 2000,
    description: 'Full, half and ten-kilometre routes along the coast with timing chips, hydration points every two kilometres and a finisher medal for all participants.' },
  { title: 'Design Systems Workshop', category: 'Workshop', location: 'Pune', venue: 'Creative Loft Koregaon Park', lat: 18.5362, lng: 73.8939, days: 12, time: '11:00', price: 1299, totalSeats: 40,
    description: 'A practical session on building and maintaining a design system, covering tokens, component APIs and the handoff between design and engineering.' },
  { title: 'Indie Film Premiere Night', category: 'Movies', location: 'Mumbai', venue: 'Regal Cinema', lat: 18.9256, lng: 72.8328, days: 18, time: '19:30', price: 350, totalSeats: 220,
    description: 'The first public screening of an award-winning independent feature, followed by a moderated question and answer session with the director and lead cast.' },
  { title: 'Esports Championship Finals', category: 'Gaming', location: 'Bengaluru', venue: 'NESCO Arena', lat: 12.9784, lng: 77.6408, days: 25, time: '15:00', price: 899, totalSeats: 800, featured: true,
    description: 'The grand finals of a season-long tournament, played live on stage with professional commentary, a fan zone and meet-and-greet sessions between matches.' },
  { title: 'Business Leaders Summit', category: 'Business', location: 'Delhi', venue: 'Taj Palace', lat: 28.5921, lng: 77.1730, days: 40, time: '09:00', price: 4999, totalSeats: 150,
    description: 'A single-track summit for founders and senior operators, covering scaling, hiring and capital strategy, with structured networking between sessions.' },
  { title: 'Classical Evening', category: 'Music', location: 'Kolkata', venue: 'Rabindra Sadan', lat: 22.5390, lng: 88.3426, days: 9, time: '18:30', price: 250, totalSeats: 400,
    description: 'An evening of Hindustani classical performances featuring three ensembles, presented in a seated auditorium with full acoustic staging.' },
];

async function seed() {
  /*
   * Seeding rewrites accounts and events. Against a production database that
   * would destroy real data, so refuse outright — the guard costs nothing and
   * the mistake is unrecoverable.
   */
  if (env.isProd) {
    console.error('\n✖ Refusing to seed with NODE_ENV=production.\n');
    process.exit(1);
  }

  await connectDB();

  console.log('\n  Seeding EventHub');
  console.log(`  database: ${mongoose.connection.name}\n`);

  if (WIPE) {
    const collections = await mongoose.connection.db.collections();
    for (const c of collections) await c.deleteMany({});
    console.log(`  ✔ wiped ${collections.length} collection(s)\n`);
  }

  // ── Users ─────────────────────────────────────────────────
  for (const data of DEMO_USERS) {
    const existing = await User.findOne({ email: data.email });

    if (existing) {
      /*
       * Assign and save rather than findOneAndUpdate: the pre-save hook is
       * what hashes the password. An update query would write the plaintext
       * straight into the database.
       */
      Object.assign(existing, data);
      await existing.save();
      console.log(`  ↻ user      ${data.email}`);
    } else {
      await User.create(data);
      console.log(`  + user      ${data.email}`);
    }
  }

  // ── Categories ────────────────────────────────────────────
  const categoryMap = new Map();
  let newCategories = 0;

  for (const data of CATEGORIES) {
    let category = await Category.findOne({ name: data.name });
    if (category) {
      Object.assign(category, data);
      await category.save();
    } else {
      category = await Category.create(data);
      newCategories += 1;
    }
    categoryMap.set(data.name, category._id);
  }
  console.log(`\n  ✔ ${CATEGORIES.length} categories (${newCategories} new)`);

  // ── Events ────────────────────────────────────────────────
  const organizer = await User.findOne({ email: 'organizer@eventhub.test' });
  let newEvents = 0;

  for (const data of EVENTS) {
    const { category, days, lat, lng, featured, ...rest } = data;

    const payload = {
      ...rest,
      category: categoryMap.get(category),
      organizer: organizer._id,
      date: inDays(days),
      coordinates: { lat, lng },
      isFeatured: Boolean(featured),
      // Pre-approved so the public listing has content immediately.
      status: 'approved',
      // A deterministic placeholder per title, so the grid isn't twelve
      // copies of the same picture.
      image: `https://picsum.photos/seed/${encodeURIComponent(data.title.slice(0, 20))}/1200/675`,
    };

    const existing = await Event.findOne({ title: data.title });

    if (existing) {
      // Preserve seats already sold rather than resetting availability.
      const sold = existing.totalSeats - existing.availableSeats;
      Object.assign(existing, payload);
      existing.availableSeats = Math.max(0, payload.totalSeats - sold);
      await existing.save();
    } else {
      await Event.create({ ...payload, availableSeats: payload.totalSeats });
      newEvents += 1;
    }
  }
  console.log(`  ✔ ${EVENTS.length} events (${newEvents} new)`);

  // ── Coupons ───────────────────────────────────────────────
  const admin = await User.findOne({ email: 'admin@eventhub.test' });

  const COUPONS = [
    { code: 'EARLY20', description: '20% off, up to ₹500', type: 'percentage', value: 20, maxDiscount: 500, validUntil: inDays(90) },
    { code: 'FLAT100', description: '₹100 off orders over ₹500', type: 'fixed', value: 100, minAmount: 500, validUntil: inDays(60) },
    { code: 'EXPIRED', description: 'Already lapsed — for testing', type: 'percentage', value: 50, validUntil: inDays(-1) },
  ];

  for (const data of COUPONS) {
    const existing = await Coupon.findOne({ code: data.code });
    if (existing) {
      Object.assign(existing, data);
      await existing.save();
    } else {
      await Coupon.create({ ...data, createdBy: admin._id });
    }
  }
  console.log(`  ✔ ${COUPONS.length} coupons`);

  // ── Sample bookings ───────────────────────────────────────
  /*
   * Gives the dashboards and analytics something to render. Seats are
   * decremented to match, so availability stays consistent with the bookings
   * that exist — otherwise the seeded data contradicts itself.
   */
  const attendee = await User.findOne({ email: 'user@eventhub.test' });
  const bookableEvents = await Event.find({ status: 'approved', price: { $gt: 0 } }).limit(3);

  let newBookings = 0;

  for (const [i, event] of bookableEvents.entries()) {
    const quantity = i + 1;
    const existing = await Booking.findOne({ user: attendee._id, event: event._id });
    if (existing) continue;

    const subtotal = event.price * quantity;

    await Booking.create({
      user: attendee._id,
      event: event._id,
      quantity,
      unitPrice: event.price,
      subtotal,
      discount: 0,
      totalAmount: subtotal,
      paymentStatus: 'paid',
      bookingStatus: 'confirmed',
      paymentIntentId: `pi_seed_${event._id}`,
    });

    await Event.findByIdAndUpdate(event._id, {
      $inc: { availableSeats: -quantity, bookingCount: quantity },
    });

    newBookings += 1;
  }
  console.log(`  ✔ ${newBookings} sample booking(s) for ${attendee.email}`);

  console.log('\n  Demo accounts');
  console.log('  ┌───────────┬──────────────────────────┬────────────────┐');
  console.log('  │ Role      │ Email                    │ Password       │');
  console.log('  ├───────────┼──────────────────────────┼────────────────┤');
  for (const u of DEMO_USERS) {
    console.log(`  │ ${u.role.padEnd(9)} │ ${u.email.padEnd(24)} │ ${u.password.padEnd(14)} │`);
  }
  console.log('  └───────────┴──────────────────────────┴────────────────┘\n');

  await disconnectDB();
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\n✖ Seed failed:', err.message);
    console.error(err);
    process.exit(1);
  });
