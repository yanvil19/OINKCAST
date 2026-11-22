// Each dot starts a little after the one before it, so the hop runs left to right like a wave.
// The delays are inline styles: the animate-* classes set the `animation` shorthand, which would
// reset a delay given by another class.
const DOT_DELAYS_MS = [0, 150, 300];

/**
 * Three square pixel dots ("...") next to the time label while a prediction is still going (picks
 * open, or locked and waiting for the result). They hop up one after another in a wave, or fade
 * for players who turn off animations (STYLES.md section 10). Only decoration: the label next to
 * them already says what's happening.
 */
export function OngoingDots() {
  return (
    <span
      aria-hidden="true"
      data-testid="ongoing-dots"
      className="inline-flex items-end gap-1 text-ink-faint"
    >
      {DOT_DELAYS_MS.map((delayMs) => (
        <span
          key={delayMs}
          className="size-1 bg-current motion-safe:animate-dot-hop motion-reduce:animate-dot-fade"
          style={{ animationDelay: `${delayMs}ms` }}
        />
      ))}
    </span>
  );
}
