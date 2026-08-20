import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiHeart } from 'react-icons/fi';
import { wishlistService } from '@/services/social.service';
import { useAuth } from '@/context/AuthContext';

/**
 * Heart toggle.
 *
 * Updates optimistically and rolls back if the request fails — a heart that
 * waits for a round trip before filling in feels broken, and the failure case
 * is rare enough to be worth the rollback.
 */
export default function WishlistButton({ eventId, className = '', showLabel = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [wishlisted, setWishlisted] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || !eventId) return;

    let cancelled = false;
    wishlistService.check(eventId)
      .then((v) => { if (!cancelled) setWishlisted(v); })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [user, eventId]);

  const toggle = async (e) => {
    // The button often sits inside a card that is itself a link.
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }

    const previous = wishlisted;
    setWishlisted(!previous);
    setBusy(true);

    try {
      const actual = await wishlistService.toggle(eventId);
      setWishlisted(actual);
    } catch (err) {
      setWishlisted(previous);
      toast.error(err.friendlyMessage || 'Could not update your wishlist');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={wishlisted}
      aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`inline-flex items-center gap-2 transition-colors ${
        wishlisted ? 'text-danger-500' : 'text-slate-400 hover:text-danger-500'
      } ${className}`}
    >
      <FiHeart className={`size-5 transition-transform ${wishlisted ? 'fill-current scale-110' : ''}`} aria-hidden="true" />
      {showLabel && <span className="text-sm">{wishlisted ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
