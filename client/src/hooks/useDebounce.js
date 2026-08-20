import { useState, useEffect } from 'react';

/**
 * Delays a rapidly-changing value.
 *
 * Used for the live search box: without it, every keystroke fires a request,
 * so typing "hackathon" sends nine of them and the results flicker as they
 * resolve out of order.
 */
export function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    // Cleanup cancels the pending update, so the timer only fires once the
    // value has been still for `delay` ms.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
