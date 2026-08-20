import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Scrolls to the top on navigation.
 *
 * The browser preserves scroll position across client-side route changes, so
 * clicking an event at the bottom of a long list otherwise opens the detail
 * page already scrolled halfway down.
 *
 * Only the pathname is watched — changing the query string (paginating,
 * filtering) should not yank the user back to the top.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
