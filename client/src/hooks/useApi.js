import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Runs an async function and tracks loading/error/data.
 *
 *   const { data, loading, error, refetch } = useApi(
 *     () => eventService.list({ featured: true }),
 *     [],
 *   );
 *
 * `deps` behaves like useEffect's dependency array — the call re-runs when
 * they change. Results from a superseded call are discarded, so rapid filter
 * changes can't land out of order and show stale data.
 */
export function useApi(fn, deps = [], { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);

  // Incremented per call; only the newest result is allowed to set state.
  const callId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const execute = useCallback(async (...args) => {
    const id = ++callId.current;
    setLoading(true);
    setError(null);

    try {
      const result = await fn(...args);
      if (mounted.current && id === callId.current) setData(result);
      return result;
    } catch (err) {
      if (mounted.current && id === callId.current) {
        setError(err.friendlyMessage || err.message || 'Something went wrong');
      }
      throw err;
    } finally {
      if (mounted.current && id === callId.current) setLoading(false);
    }
    // fn is intentionally excluded: callers pass inline arrows, which would
    // be a new reference every render and loop forever.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (immediate) execute().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [execute, immediate]);

  return { data, loading, error, refetch: execute, setData };
}
