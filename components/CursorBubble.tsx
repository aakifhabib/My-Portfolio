"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Liquid-glass cursor lens.
 *
 * A glass sphere that trails the mouse and bends the page beneath it — the
 * same idea as the VFX-JS "Liquid Glass" post-effect, done with CSS
 * backdrop-filter plus an SVG displacement map (no WebGL, no dependency).
 *
 * Desktop only: it mounts solely for devices with a fine, hovering pointer
 * (a mouse or trackpad), so phones and tablets never show it, and it is
 * skipped entirely when the visitor prefers reduced motion.
 */

const FINE_POINTER = "(hover: hover) and (pointer: fine)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const INTERACTIVE_SELECTOR = 'a, button, summary, input, textarea, select, label, [role="button"]';
const FILTER_ID = "lens-refract";

const MAP_SIZE = 256;

/** A radial displacement map: 128 = no shift, inward-shifted toward the rim. */
function buildLensMap() {
  const canvas = document.createElement("canvas");
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const image = ctx.createImageData(MAP_SIZE, MAP_SIZE);
  const data = image.data;

  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      const u = ((x + 0.5) / MAP_SIZE) * 2 - 1;
      const v = ((y + 0.5) / MAP_SIZE) * 2 - 1;
      const r = Math.hypot(u, v);
      const i = (y * MAP_SIZE + x) * 4;

      if (r >= 1) {
        data[i] = 128;
        data[i + 1] = 128;
        data[i + 2] = 128;
        data[i + 3] = 0;
        continue;
      }

      // Sphere-cap bulge: flat in the middle, steep at the rim.
      const bulge = 1 - Math.sqrt(1 - r * r);
      const nx = r > 1e-5 ? u / r : 0;
      const ny = r > 1e-5 ? v / r : 0;

      data[i] = Math.round(128 - 127 * bulge * nx);
      data[i + 1] = Math.round(128 - 127 * bulge * ny);
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function subscribe(callback: () => void) {
  const fine = window.matchMedia(FINE_POINTER);
  const motion = window.matchMedia(REDUCED_MOTION);
  fine.addEventListener("change", callback);
  motion.addEventListener("change", callback);
  return () => {
    fine.removeEventListener("change", callback);
    motion.removeEventListener("change", callback);
  };
}

function isEligible() {
  return window.matchMedia(FINE_POINTER).matches && !window.matchMedia(REDUCED_MOTION).matches;
}

export default function CursorBubble() {
  const enabled = useSyncExternalStore(subscribe, isEligible, () => false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<SVGFEImageElement>(null);

  // Feed the generated displacement map to the SVG filter.
  useEffect(() => {
    if (!enabled) return;
    const href = buildLensMap();
    if (href) mapRef.current?.setAttribute("href", href);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const el = bubbleRef.current;
    const ring = ringRef.current;
    if (!el || !ring) return;

    let raf = 0;
    let lastTime = 0;
    let shown = false;
    let hovering = false;
    let pressTimer = 0;

    // Position (x/y) and velocity (vx/vy) of the lens — it slides after the pointer.
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let vx = 0;
    let vy = 0;

    const apply = () => {
      const transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      el.style.transform = transform;
      ring.style.transform = transform;
    };

    const paint = (now: number) => {
      raf = 0;
      const dt = Math.min(now - lastTime || 16.67, 34);
      lastTime = now;

      // Spring toward the pointer. Lower stiffness = lazier glass.
      const stiffness = 0.16;
      const damping = 0.74;
      const steps = Math.max(1, Math.round(dt / 8.33));
      const step = dt / steps / 16.67;

      for (let i = 0; i < steps; i++) {
        vx = (vx + (tx - x) * stiffness * step) * Math.pow(damping, step);
        vy = (vy + (ty - y) * stiffness * step) * Math.pow(damping, step);
        x += vx * step;
        y += vy * step;
      }

      apply();

      const moving = Math.abs(tx - x) > 0.05 || Math.abs(ty - y) > 0.05 || Math.abs(vx) > 0.02 || Math.abs(vy) > 0.02;
      if (moving) {
        raf = window.requestAnimationFrame(paint);
      } else {
        x = tx;
        y = ty;
        vx = 0;
        vy = 0;
        apply();
      }
    };

    const kick = (now: number) => {
      if (!raf) {
        lastTime = now;
        raf = window.requestAnimationFrame(paint);
      }
    };

    const setHover = (next: boolean) => {
      if (next === hovering) return;
      hovering = next;
      el.classList.toggle("is-hover", next);
    };

    const show = () => {
      if (shown) return;
      shown = true;
      el.classList.add("is-visible");
    };

    const hide = () => {
      shown = false;
      el.classList.remove("is-visible");
      setHover(false);
    };

    const onPointerMove = (event: PointerEvent) => {
      // Touch and pen never drive the lens.
      if (event.pointerType === "touch") return;

      tx = event.clientX;
      ty = event.clientY;

      if (!shown) {
        // First sighting: appear under the pointer instead of flying in.
        x = tx;
        y = ty;
        vx = 0;
        vy = 0;
        apply();
        show();
      }

      const target = event.target instanceof Element ? event.target : null;
      setHover(Boolean(target?.closest(INTERACTIVE_SELECTOR)));
      kick(event.timeStamp);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      ring.classList.remove("is-pressed");
      // Restart the animation even on rapid clicks.
      void ring.offsetWidth;
      ring.classList.add("is-pressed");
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => ring.classList.remove("is-pressed"), 600);
    };

    const onPointerLeave = (event: PointerEvent) => {
      // relatedTarget is null only when the pointer leaves the window entirely.
      if (event.relatedTarget === null) hide();
    };

    const onWindowBlur = () => hide();

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onWindowBlur);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(pressTimer);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <>
      {/* Displacement map for the refraction; hidden, no layout footprint. */}
      <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
        <defs>
          <filter id={FILTER_ID} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage ref={mapRef} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="96" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <div ref={bubbleRef} className="cursor-bubble" aria-hidden="true" />
      <div ref={ringRef} className="cursor-bubble-ring" aria-hidden="true" />
    </>
  );
}
