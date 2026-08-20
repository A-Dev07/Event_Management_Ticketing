/**
 * Scrolling ticker strip — pure CSS animation, black band with acid type.
 *
 * The content is rendered twice and the track slides exactly half its own
 * width, so the loop is seamless at any viewport size. Decorative only, so
 * it's hidden from screen readers; prefers-reduced-motion freezes it via the
 * global media query in index.css.
 */
const DEFAULT_ITEMS = [
  'Instant QR tickets',
  'No hidden fees',
  'Scan & go',
  'EventHub',
  'Secure payments',
  'Cancel anytime',
];

export default function Marquee({ items = DEFAULT_ITEMS, reverse = false }) {
  const line = items.map((t) => t.toUpperCase()).join('  ✦  ');

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-y-4 border-ink bg-ink-900 py-2.5 dark:border-paper"
    >
      <div
        className="marquee-track"
        style={reverse ? { animationDirection: 'reverse' } : undefined}
      >
        {[0, 1].map((i) => (
          <span
            key={i}
            className="whitespace-nowrap pr-8 font-display text-lg uppercase tracking-wide text-acid"
          >
            {line}&nbsp;&nbsp;✦&nbsp;&nbsp;
          </span>
        ))}
      </div>
    </div>
  );
}
