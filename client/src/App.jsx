/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║  SHARED FILE — see docs/TEAM.md                                  ║
 * ║  The complete route table is already declared. Shipping a page    ║
 * ║  means swapping its <Placeholder .../> for your component —       ║
 * ║  the route itself never changes.                                  ║
 * ║  Commit changes to this file alone, and push immediately.         ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
import { Routes, Route } from 'react-router-dom';

import PublicLayout from '@/layouts/PublicLayout';
import DashboardLayout from '@/layouts/DashboardLayout';
import ProtectedRoute from '@/components/ProtectedRoute';
import Placeholder from '@/pages/Placeholder';

// ── Shipped pages (FE1, Module 3) ───────────────────────────
import Home from '@/pages/public/Home';
import About from '@/pages/public/About';
import Contact from '@/pages/public/Contact';
import Events from '@/pages/public/Events';
import EventDetails from '@/pages/public/EventDetails';
import Login from '@/pages/public/Login';
import Register from '@/pages/public/Register';
import ForgotPassword from '@/pages/public/ForgotPassword';
import ResetPassword from '@/pages/public/ResetPassword';
import NotFound from '@/pages/public/NotFound';

// ── User area (FE2, Module 8) ───────────────────────────────
import UserDashboard from '@/pages/user/Dashboard';
import Profile from '@/pages/user/Profile';
import MyTickets from '@/pages/user/MyTickets';
import BookingHistory from '@/pages/user/BookingHistory';
import PaymentHistory from '@/pages/user/PaymentHistory';
import Checkout from '@/pages/user/Checkout';
import BookingConfirmation from '@/pages/user/BookingConfirmation';
import Wishlist from '@/pages/user/Wishlist';

// ── Organizer (FE2, Module 9) ───────────────────────────────
import OrganizerDashboard from '@/pages/organizer/Dashboard';
import MyEvents from '@/pages/organizer/MyEvents';
import EventForm from '@/pages/organizer/EventForm';
import EventAttendees from '@/pages/organizer/EventAttendees';
import ScanTickets from '@/pages/organizer/ScanTickets';
import Revenue from '@/pages/organizer/Revenue';

// ── Admin (FE2, Module 10) ──────────────────────────────────
import AdminDashboard from '@/pages/admin/Dashboard';
import AdminUsers from '@/pages/admin/Users';
import AdminEvents from '@/pages/admin/Events';
import AdminPayments from '@/pages/admin/Payments';
import AdminReports from '@/pages/admin/Reports';
import AdminSettings from '@/pages/admin/Settings';

// Remaining routes still resolve to a placeholder naming their owner
// and module — swap the element as each page lands.
const P = (props) => <Placeholder {...props} />;

export default function App() {
  return (
    <Routes>
      {/* ── Public ───────────────────────────────────────────── */}
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="events" element={<Events />} />
        <Route path="events/:idOrSlug" element={<EventDetails />} />

        {/* Auth — public, but each redirects away if already signed in */}
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password/:token" element={<ResetPassword />} />
      </Route>

      {/* ── User ─────────────────────────────────────────────── */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute roles={['user', 'organizer', 'admin']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<UserDashboard />} />
        <Route path="profile" element={<Profile />} />
        <Route path="tickets" element={<MyTickets />} />
        <Route path="bookings" element={<BookingHistory />} />
        <Route path="payments" element={<PaymentHistory />} />
        <Route path="wishlist" element={<Wishlist />} />
      </Route>

      {/* Checkout sits outside the dashboard chrome — a focused, distraction-free
          payment screen converts better than one wrapped in navigation. */}
      <Route
        path="/checkout/:bookingId"
        element={
          <ProtectedRoute roles={['user', 'organizer', 'admin']}>
            <Checkout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/booking/:bookingId/confirmation"
        element={
          <ProtectedRoute roles={['user', 'organizer', 'admin']}>
            <BookingConfirmation />
          </ProtectedRoute>
        }
      />

      {/* ── Organizer ────────────────────────────────────────── */}
      <Route
        path="/organizer"
        element={
          <ProtectedRoute roles={['organizer', 'admin']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<OrganizerDashboard />} />
        <Route path="events" element={<MyEvents />} />
        <Route path="events/create" element={<EventForm />} />
        <Route path="events/:id/edit" element={<EventForm />} />
        <Route path="events/:id/tickets" element={<EventAttendees />} />
        <Route path="scan" element={<ScanTickets />} />
        <Route path="analytics" element={<Revenue />} />
        <Route path="revenue" element={<Revenue />} />
      </Route>

      {/* ── Admin ────────────────────────────────────────────── */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route
          path="organizers"
          element={
            <AdminUsers
              roleFilter="organizer"
              title="Organizer management"
              subtitle="Accounts that can create and sell events."
            />
          }
        />
        <Route path="events" element={<AdminEvents />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      {/* ── Fallbacks ────────────────────────────────────────── */}
      {/* Rendered inside PublicLayout so a wrong URL still has nav and footer. */}
      <Route element={<PublicLayout />}>
        <Route path="/404" element={<NotFound />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
