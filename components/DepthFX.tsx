"use client";

import { useEffect } from "react";

/**
 * Site-wide depth driver for the 3D pass.
 *
 * Two things, both purely decorative and both skipped for touch / narrow /
 * reduced-motion visitors:
 *
 *  1. A smoothed pointer field written to <html> as `--px` / `--py` (-1..1).
 *     The stylesheet multiplies those into the hero headline, portrait stack,
 *     marquee ribbon, section headings and footer watermark so the whole page
 *     sits in one shared perspective that leans with the cursor.
 *
 *  2. A magnetic pull on calls-to-action (`.btn`, `.header-cta`, `.copy-btn`,
 *     `.footer-socials a`, `.menu-toggle`): while the pointer is over one it
 *     leans toward the cursor by a few pixels via `--mgx` / `--mgy`.
 *
 * One requestAnimationFrame loop, started on demand and stopped as soon as
 * every value has settled, so an idle page runs no animation frames at all.
 */

const MAGNET_SELECTOR = ".btn, .header-cta, .copy-btn, .footer-socials a, .menu-toggle";

type Magnet = { tx: number; ty: number; cx: number; cy: number };

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export default function DepthFX() {
  useEffect(() => {
    const root = document.documentElement;
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqWide = window.matchMedia("(min-width: 901px)");

    let enabled = false;
    let raf = 0;

    // Shared pointer field
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let rootDirty = false;

    const magnets = new Map<HTMLElement, Magnet>();

    const writeRoot = () => {
      if (!rootDirty) return;
      rootDirty = false;
      root.style.setProperty("--px", cx.toFixed(3));
      root.style.setProperty("--py", cy.toFixed(3));
    };

    const writeMagnet = (el: HTMLElement, m: Magnet) => {
      el.style.setProperty("--mgx", `${m.cx.toFixed(2)}px`);
      el.style.setProperty("--mgy", `${m.cy.toFixed(2)}px`);
    };

    const clearAll = () => {
      root.style.removeProperty("--px");
      root.style.removeProperty("--py");
      magnets.forEach((_m, el) => {
        el.style.removeProperty("--mgx");
        el.style.removeProperty("--mgy");
      });
      magnets.clear();
    };

    const tick = () => {
      raf = 0;
      let busy = false;

      // Ease the pointer field toward its target.
      const kx = tx - cx;
      const ky = ty - cy;
      const K = 0.12;
      if (Math.abs(kx) > 0.0008 || Math.abs(ky) > 0.0008) {
        cx += kx * K;
        cy += ky * K;
        rootDirty = true;
        busy = true;
      } else if (cx !== tx || cy !== ty) {
        cx = tx;
        cy = ty;
        rootDirty = true;
      }
      writeRoot();

      magnets.forEach((m, el) => {
        const dx = m.tx - m.cx;
        const dy = m.ty - m.cy;
        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
          m.cx += dx * 0.18;
          m.cy += dy * 0.18;
          writeMagnet(el, m);
          busy = true;
        } else if (m.cx !== m.tx || m.cy !== m.ty) {
          m.cx = m.tx;
          m.cy = m.ty;
          writeMagnet(el, m);
          if (m.cx === 0 && m.cy === 0) {
            el.style.removeProperty("--mgx");
            el.style.removeProperty("--mgy");
            magnets.delete(el);
          }
        }
      });

      if (busy) raf = window.requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!enabled || raf) return;
      raf = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!enabled || event.pointerType === "touch") return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      tx = clamp((event.clientX / w) * 2 - 1, -1, 1);
      ty = clamp((event.clientY / h) * 2 - 1, -1, 1);
      kick();
    };

    const onPointerLeave = () => {
      if (!enabled) return;
      tx = 0;
      ty = 0;
      kick();
    };

    // ---- Magnetic calls-to-action -----------------------------------------

    const magnetHandlers = new WeakMap<
      HTMLElement,
      { move: (e: PointerEvent) => void; leave: (e: PointerEvent) => void }
    >();

    const bindMagnet = (el: HTMLElement) => {
      if (magnetHandlers.has(el)) return;
      const move = (event: PointerEvent) => {
        if (!enabled || event.pointerType === "touch") return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const pullX = Math.min(rect.width * 0.12, 9);
        const pullY = Math.min(rect.height * 0.3, 7);
        const nx = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        const ny = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
        let m = magnets.get(el);
        if (!m) {
          m = { tx: 0, ty: 0, cx: 0, cy: 0 };
          magnets.set(el, m);
        }
        m.tx = nx * pullX;
        m.ty = ny * pullY;
        kick();
      };
      const leave = () => {
        const m = magnets.get(el);
        if (!m) return;
        m.tx = 0;
        m.ty = 0;
        kick();
      };
      el.addEventListener("pointermove", move, { passive: true });
      el.addEventListener("pointerleave", leave);
      el.addEventListener("pointercancel", leave);
      magnetHandlers.set(el, { move, leave });
    };

    const magnetsEls = Array.from(document.querySelectorAll<HTMLElement>(MAGNET_SELECTOR));
    magnetsEls.forEach(bindMagnet);

    // ---- Enable / disable -------------------------------------------------

    const sync = () => {
      const next = !mqReduce.matches && mqWide.matches && !document.hidden;
      if (next === enabled) return;
      enabled = next;
      if (!enabled) {
        if (raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
        tx = ty = cx = cy = 0;
        clearAll();
      } else {
        kick();
      }
    };

    sync();
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    root.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);
    document.addEventListener("visibilitychange", sync);
    mqReduce.addEventListener("change", sync);
    mqWide.addEventListener("change", sync);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
      document.removeEventListener("visibilitychange", sync);
      mqReduce.removeEventListener("change", sync);
      mqWide.removeEventListener("change", sync);
      magnetsEls.forEach((el) => {
        const h = magnetHandlers.get(el);
        if (!h) return;
        el.removeEventListener("pointermove", h.move);
        el.removeEventListener("pointerleave", h.leave);
        el.removeEventListener("pointercancel", h.leave);
      });
      magnets.clear();
      root.style.removeProperty("--px");
      root.style.removeProperty("--py");
    };
  }, []);

  return null;
}
