import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

/**
 * Route guard.
 *
 *   <ProtectedRoute roles={['admin']}><AdminPage /></ProtectedRoute>
 *
 * This is a UX affordance, not a security boundary — anyone can edit the
 * bundle. Every protected endpoint must enforce the same rule server-side.
 */
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  // Wait for the session-restore attempt, or a signed-in user gets bounced
  // to /login on every hard refresh.
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="size-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  if (!user) {
    // Remember where they were headed so login can send them back.
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles?.length && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
