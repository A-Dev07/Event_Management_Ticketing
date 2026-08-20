import { useEffect, useState } from 'react';
import { FiSun, FiMoon } from 'react-icons/fi';

const STORAGE_KEY = 'eventhub-theme';

/**
 * Light/dark toggle.
 *
 * The initial class is applied by the inline script in index.html before
 * first paint — this component only reads that state and lets the user
 * change it, so there's no flash of the wrong theme on load.
 */
export default function ThemeToggle() {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light');
    } catch {
      // Private browsing can block writes; the toggle still works for this session.
    }
  }, [dark]);

  return (
    <button
      type="button"
      onClick={() => setDark((v) => !v)}
      className="btn-ghost p-2"
      aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}
    >
      {dark ? <FiSun className="size-5" /> : <FiMoon className="size-5" />}
    </button>
  );
}
