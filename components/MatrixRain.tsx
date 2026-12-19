"use client";

import { useEffect, useRef } from "react";
import { createMatrixRain, type MatrixRain as Rain } from "@/lib/matrix-rain";

/**
 * Animated "digital rain" backdrop for the contact slab.
 *
 * The supplied markup is kept verbatim: one `.matrix-container` holding five
 * `.matrix-pattern` sheets of forty empty `.matrix-column` strips each. On top
 * of it sits a canvas driven by `lib/matrix-rain.ts` — three depth planes of
 * independently falling glyph streams, a pointer field that parts the columns
 * and wakes the dormant glyphs, and expanding rings on clicks.
 *
 * Lifecycle:
 *  - The simulation only runs while the slab is on screen (IntersectionObserver)
 *    and the tab is visible; scrolling away stops the loop entirely.
 *  - `prefers-reduced-motion` replaces the loop with one still frame.
 *  - ≤900px runs a lighter two-plane path at a capped pixel ratio and frame
 *    budget; the canvas is skipped entirely if it cannot get a 2D context.
 *  - Focusing a field inside the contact form calms the rain (the `.calm`
 *    class) so the form stays the brightest thing on the slab.
 *
 * Decorative only: the whole layer is hidden from assistive tech and never
 * takes pointer events, so the copy, links and form are untouched.
 */

const PATTERNS = 5;
const COLUMNS = 40;

export default function MatrixRain() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    // Flag live BEFORE the engine measures the host: under reduced motion the
    // v6 stylesheet hides .matrix-container, and a hidden host has zero size,
    // so the canvas would never get laid out.
    const section = host.closest<HTMLElement>("#contact");
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqCompact = window.matchMedia("(max-width: 900px)");

    host.classList.add("is-live");

    const rain: Rain | null = createMatrixRain(canvas);
    if (!rain) {
      // no 2D context: the CSS rain in the markup stays
      host.classList.remove("is-live");
      return;
    }

    let onScreen = false;
    let visible = !document.hidden;
    let disposed = false;
    let introDone = false;
    let introTimer = 0;

    const sync = () => {
      if (disposed) return;
      if (onScreen && visible && !mqReduce.matches) {
        rain.start();
      } else {
        rain.stop();
        if (mqReduce.matches || onScreen) rain.renderStill();
      }
    };

    const applyMode = () => {
      rain.setReducedMotion(mqReduce.matches);
      rain.setCompact(mqCompact.matches);
      if (mqReduce.matches) rain.loadKana();
      if (mqReduce.matches) {
        rain.stop();
        rain.renderStill();
      } else {
        sync();
      }
    };

    applyMode();

    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              onScreen = entries[entries.length - 1]?.isIntersecting ?? false;
              if (onScreen) {
                rain.loadKana();
                // "Boot-up": the first time the slab arrives, a single code
                // storm sweeps the field so the rain visibly switches on.
                if (!introDone && !mqReduce.matches) {
                  introDone = true;
                  introTimer = window.setTimeout(() => {
                    if (!disposed) rain.surge();
                  }, 420);
                }
              }
              sync();
            },
            { rootMargin: "120px 0px 120px 0px", threshold: 0.01 },
          )
        : null;
    if (observer) observer.observe(section ?? host);

    const onVisibility = () => {
      visible = !document.hidden;
      sync();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const onResize = () => rain.resize();
    window.addEventListener("resize", onResize);
    // The slab changes height when the copy reflows (font load, orientation,
    // form errors), so track the host box itself, not just the window.
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(host);
    mqReduce.addEventListener("change", applyMode);
    mqCompact.addEventListener("change", applyMode);

    // Pointer field. Coordinates are local to the backdrop layer (which fills
    // the slab); pointer movement over the slab is tracked on the window so
    // that moving across the form or the copy still stirs the rain behind it.
    let pointerRaf = 0;
    let px = 0;
    let py = 0;
    let hasPointer = false;
    const flushPointer = () => {
      pointerRaf = 0;
      if (disposed) return;
      if (hasPointer) rain.setPointer(px, py);
      else rain.clearPointer();
    };
    const queuePointer = (x: number, y: number) => {
      const rect = host.getBoundingClientRect();
      px = x - rect.left;
      py = y - rect.top;
      hasPointer = px > -80 && py > -80 && px < rect.width + 80 && py < rect.height + 80;
      if (!pointerRaf) pointerRaf = requestAnimationFrame(flushPointer);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      queuePointer(event.clientX, event.clientY);
    };
    const onPointerLeave = () => {
      hasPointer = false;
      if (!pointerRaf) pointerRaf = requestAnimationFrame(flushPointer);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && (event.button !== 0 || !hasPointer)) return;
      if (event.pointerType === "touch") {
        // Touch has no hover: convert the touch to local coords, send a ring,
        // and leave the pointer field off so nothing stays stuck "hovered".
        const rect = host.getBoundingClientRect();
        const tx = event.clientX - rect.left;
        const ty = event.clientY - rect.top;
        rain.ripple(tx, ty, 0.75);
        return;
      }
      rain.setPointer(px, py);
      rain.ripple(px, py, 0.9);
    };

    // Double-click anywhere on the slab trips the classic "code storm": a
    // short burst where glyphs flash bright across every plane and the stream
    // heads lurch forward. Single clicks just send a ripple.
    const onDoubleClick = (event: MouseEvent) => {
      if (!section) return;
      const rect = section.getBoundingClientRect();
      if (event.clientY < rect.top || event.clientY > rect.bottom) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea, select, label")) return;
      rain.surge();
    };
    section?.addEventListener("dblclick", onDoubleClick);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);

    // Calm the rain while a form field has focus.
    const form = section?.querySelector<HTMLElement>(".contact-form");
    const onFocusIn = () => {
      host.classList.add("calm");
      rain.setCalm(true);
    };
    const onFocusOut = () => {
      host.classList.remove("calm");
      rain.setCalm(false);
    };
    form?.addEventListener("focusin", onFocusIn);
    form?.addEventListener("focusout", onFocusOut);

    // Rebuild the glyph atlas once the mono face has decoded, and pull in the
    // kana subset so the rain can use the film's katakana glyphs.
    if (onScreen || mqReduce.matches) rain.loadKana();
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!disposed) rain.refreshFonts();
      });
    }

    return () => {
      disposed = true;
      if (pointerRaf) cancelAnimationFrame(pointerRaf);
      if (introTimer) window.clearTimeout(introTimer);
      observer?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      mqReduce.removeEventListener("change", applyMode);
      mqCompact.removeEventListener("change", applyMode);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
      section?.removeEventListener("dblclick", onDoubleClick);
      form?.removeEventListener("focusin", onFocusIn);
      form?.removeEventListener("focusout", onFocusOut);
      rain.destroy();
      host.classList.remove("is-live");
    };
  }, []);

  return (
    <div className="matrix-container" ref={hostRef} aria-hidden="true">
      <canvas className="matrix-canvas" ref={canvasRef} />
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
