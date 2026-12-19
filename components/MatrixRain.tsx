/**
 * Animated "digital rain" backdrop for the contact slab.
 *
 * Keeps the supplied markup exactly: one `.matrix-container` holding five
 * `.matrix-pattern` sheets of forty empty `.matrix-column` strips each. All
 * of the glyphs, depth layering and the falling motion come from CSS
 * (`app/globals.css` — "THEME v6 — Contact: matrix-rain backdrop"), so the
 * columns stay empty here and nothing ships JavaScript: the fall is a single
 * `transform` keyframe per column, the rest is per-column delays/durations.
 *
 * Decorative only: hidden from assistive tech, no pointer events, and the
 * animation is replaced with a still frame for `prefers-reduced-motion`.
 */

const PATTERNS = 5;
const COLUMNS = 40;

export default function MatrixRain() {
  return (
    <div className="matrix-container" aria-hidden="true">
      {Array.from({ length: PATTERNS }, (_, pattern) => (
        <div className="matrix-pattern" key={`pattern-${pattern}`}>
          {Array.from({ length: COLUMNS }, (_, column) => (
            <div className="matrix-column" key={`column-${column}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
