"use client";

import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";

type HoloCardProps = {
  children: ReactNode;
  className?: string;
  /** Colour family for the sheen: "ember" (warm) or "aurora" (cool-warm balance). */
  tone?: "ember" | "aurora" | "gold";
  /** Adds the slowly rotating hologram loop used for the featured project. */
  auto?: boolean;
  style?: CSSProperties;
};

/**
 * A holographic 3D card shell.
 *
 * Pointer position sets --ratio-x / --ratio-y (-1..1) which drives a gentle
 * perspective tilt and slides the iridescent gradient, scanline mask and
 * glow layer across the card. All motion is plain CSS driven by those two
 * custom properties, so it stays cheap and respects reduced-motion rules.
 */
export default function HoloCard({ children, className, tone = "ember", auto = false, style }: HoloCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const update = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((clientY - rect.top) / rect.height) * 2 - 1;
    el.style.setProperty("--ratio-x", Math.max(-1, Math.min(1, x)).toFixed(3));
    el.style.setProperty("--ratio-y", Math.max(-1, Math.min(1, y)).toFixed(3));
  };

  const reset = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--ratio-x", "0");
    el.style.setProperty("--ratio-y", "0");
  };

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    update(event.clientX, event.clientY);
  };

  const handleLeave = () => reset();

  // Keyboard focus also warms the hologram up, at a fixed flattering angle.
  const handleFocus = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--ratio-x", "0.42");
    el.style.setProperty("--ratio-y", "-0.32");
  };

  return (
    <div
      ref={ref}
      className={["holo", `holo--${tone}`, auto ? "holo--auto" : "", className ?? ""].filter(Boolean).join(" ")}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onFocus={handleFocus}
      onBlur={handleLeave}
      style={style}
    >
      <div className="holo-tilt">
        <div className="holo-surface">
          {children}
          <span className="holo-bg" aria-hidden="true" />
          <span className="holo-lines" aria-hidden="true" />
          <span className="holo-circles" aria-hidden="true" />
          <span className="holo-edge" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
