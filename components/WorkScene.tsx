"use client";

import { useEffect, useRef } from "react";
import { projects } from "@/lib/content";

/**
 * Work scene — "the gallery".
 *
 * A pinned canvas film that runs behind the Selected Work slab:
 *
 *   - three slow aurora lights (one per project: ember-rose for DukaanWhats,
 *     gold for KaamHoGaya.pk, steel for Financify Pro) drift across the slab.
 *     The one belonging to the project you are currently reading rises and
 *     warms; the others fall back, so each project gets its own tint of the
 *     backdrop.
 *   - a starfield of fine dust drifts and twinkles; the pointer parts it and
 *     lights it, and a click sends an expanding ring through the field.
 *   - a comet head rides a vertical track down the slab's left edge at the
 *     current reading progress, with a short fading tail.
 *   - a mono HUD (project index + percentage) sits bottom-right while the
 *     slab is on screen, and a 2px accent hairline runs along the slab's top.
 *
 * The DOM is the source of truth; this only switches on (`.is-live` on the
 * section) on desktop widths with motion allowed. Every frame is a pure
 * function of scroll progress and time, so scrolling back plays it in reverse.
 */

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function hashInt(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}
const h01 = (i: number, salt: number) => (hashInt(i * 2654435761, salt * 97, 13) >>> 8) / 16777216;

type Accent = [number, number, number];
// One light per project, in the project's own accent family.
const ACCENTS: Accent[] = [
  [255, 138, 92], // DukaanWhats — ember / rose
  [240, 211, 145], // KaamHoGaya.pk — champagne gold
  [159, 180, 201], // Financify Pro — steel
];

type Mote = { bx: number; by: number; z: number; sp: number; size: number; phase: number; tw: number; gold: boolean };

function makeGlow([r, g, b]: Accent): HTMLCanvasElement {
  const size = 256;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const c = cv.getContext("2d");
  if (c) {
    const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.82)`);
    grad.addColorStop(0.26, `rgba(${r}, ${g}, ${b}, 0.3)`);
    grad.addColorStop(0.58, `rgba(${r}, ${g}, ${b}, 0.075)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
  }
  return cv;
}

export default function WorkScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const chapterRef = useRef<HTMLElement>(null);
  const pctRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const section = canvas.closest<HTMLElement>("section");
    if (!section) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqWide = window.matchMedia("(min-width: 901px)");

    const GLOWS = ACCENTS.map(makeGlow);

    let active = false;
    let running = false;
    let raf = 0;
    let last = 0;
    let t = 0;
    let dpr = 1;
    let W = 0;
    let H = 0;
    let slabH = 0;
    let vh = 0;
    let winTop = 0;
    let lastCanvasY = -1;
    let p = 0;
    let quality = 1;
    let slow = 0;

    let projectsEls: HTMLElement[] = [];
    let projectCenters: number[] = [];
    let activeIdx = 0;

    let hudEl: HTMLElement | null = null;
    let chapterShown = -1;
    let pctShown = -1;
    let toneShown = -1;
    const TONES = ["ember", "gold", "steel"];

    // pointer spotlight on the project card under the cursor
    let spotEl: HTMLElement | null = null;
    let spotX = 0;
    let spotY = 0;
    let spotRaf = 0;
    const flushSpot = () => {
      spotRaf = 0;
      if (!spotEl) return;
      const r = spotEl.getBoundingClientRect();
      if (r.width && r.height) {
        spotEl.style.setProperty("--mx", `${(((spotX - r.left) / r.width) * 100).toFixed(1)}%`);
        spotEl.style.setProperty("--my", `${(((spotY - r.top) / r.height) * 100).toFixed(1)}%`);
      }
      spotEl = null;
    };

    const pointer = { active: false, tx: 0, ty: 0, x: 0, y: 0, pulse: 0 };
    const ripple = { on: false, age: 0, x: 0, y: 0, dur: 1.0 };

    let motes: Mote[] = [];
    const buildMotes = () => {
      const N = quality ? 130 : 70;
      motes = new Array(N);
      for (let i = 0; i < N; i++) {
        const z = 0.3 + h01(i, 3) * 0.7;
        motes[i] = {
          bx: h01(i, 1),
          by: h01(i, 2),
          z,
          sp: 3 + h01(i, 4) * 12,
          size: (0.6 + h01(i, 5) * 1.6) * (0.6 + 0.4 * z),
          phase: h01(i, 6) * Math.PI * 2,
          tw: 0.5 + h01(i, 7) * 1.8,
          gold: h01(i, 8) > 0.55,
        };
      }
    };

    const measure = () => {
      const sr = section.getBoundingClientRect();
      const oy = sr.top + section.clientTop;
      projectsEls = Array.from(section.querySelectorAll<HTMLElement>(".project"));
      projectCenters = projectsEls.map((el) => {
        const r = el.getBoundingClientRect();
        return r.top - oy + r.height / 2;
      });
    };

    const layout = () => {
      if (!active) return;
      vh = window.innerHeight;
      slabH = section.clientHeight;
      W = section.clientWidth;
      H = Math.min(vh, slabH);
      dpr = Math.min(window.devicePixelRatio || 1, quality ? 1.4 : 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      lastCanvasY = -1;
      buildMotes();
      measure();
      read();
    };

    const read = () => {
      if (!active || document.hidden) return;
      const sr = section.getBoundingClientRect();
      vh = window.innerHeight;
      const nextWinTop = clamp(-sr.top, 0, Math.max(0, slabH - H));
      if (Math.abs(nextWinTop - winTop) > 0.01) {
        const d = nextWinTop - winTop;
        pointer.y -= d;
        pointer.ty -= d;
        winTop = nextWinTop;
      }
      if (Math.abs(winTop - lastCanvasY) > 0.4) {
        lastCanvasY = winTop;
        canvas.style.transform = `translate3d(0, ${winTop.toFixed(1)}px, 0)`;
      }
      p = clamp((vh * 0.9 - sr.top) / (slabH + vh * 0.8), 0, 1);

      if (progressRef.current) progressRef.current.style.setProperty("--p", p.toFixed(4));

      // which project is at the reading focus line?
      const focusY = winTop + H * 0.54;
      let idx = 0;
      for (let i = 0; i < projectCenters.length; i++) if (focusY >= projectCenters[i] - 40) idx = i;
      if (idx !== activeIdx) {
        activeIdx = idx;
      }
      if (idx !== toneShown) {
        toneShown = idx;
        section.dataset.activeTone = TONES[idx] ?? "gold";
      }
      for (let i = 0; i < projectsEls.length; i++) {
        projectsEls[i].classList.toggle("is-current", i === idx);
        // how far this card is through the reading band, then quantized so the
        // preview rests cleanly on one screenshot and glides to the next one
        // across a short window of scroll (never parked on the seam).
        const r = projectsEls[i].getBoundingClientRect();
        const prog = clamp((vh * 0.86 - r.top) / (vh * 0.86 + r.height - vh * 0.18), 0, 1);
        const win = clamp((prog - 0.34) / 0.24, 0, 1);
        const k = win * win * (3 - 2 * win);
        projectsEls[i].style.setProperty("--scrub", k.toFixed(4));
      }

      if (chapterRef.current) {
        const proj = projects[idx] ?? projects[0];
        if (idx !== chapterShown) {
          chapterShown = idx;
          chapterRef.current.textContent = `${proj.index} — ${proj.title}`;
        }
      }
      const pct = Math.round(p * 100);
      if (pctRef.current && pct !== pctShown) {
        pctShown = pct;
        pctRef.current.textContent = `${pct}%`;
      }
      if (hudEl) hudEl.style.transform = `translate(-50%, ${(winTop + H - 40).toFixed(1)}px)`;
      if (barRef.current) barRef.current.style.transform = `translate3d(0, ${winTop.toFixed(1)}px, 0)`;

      const visible = sr.bottom > -120 && sr.top < vh + 120;
      if (visible) start();
      else stop();
    };

    const toSlab = (clientX: number, clientY: number) => {
      const sr = section.getBoundingClientRect();
      return { x: clientX - sr.left - section.clientLeft, y: clientY - sr.top - section.clientTop };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!active || event.pointerType === "touch") return;
      const pt = toSlab(event.clientX, event.clientY);
      const inside = pt.x > -80 && pt.y > -80 && pt.x < W + 80 && pt.y < slabH + 80;
      pointer.active = inside;
      if (!inside) return;
      pointer.tx = pt.x;
      pointer.ty = pt.y;
      const target = event.target as Element | null;
      const card = target?.closest<HTMLElement>(".project");
      if (card) {
        spotEl = card;
        spotX = event.clientX;
        spotY = event.clientY;
        if (!spotRaf) spotRaf = window.requestAnimationFrame(flushSpot);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!active || event.pointerType === "touch" || event.button !== 0) return;
      const pt = toSlab(event.clientX, event.clientY);
      if (pt.x < -40 || pt.y < -40 || pt.x > W + 40 || pt.y > slabH + 40) return;
      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.tx = pt.x;
      pointer.ty = pt.y;
      pointer.active = true;
      pointer.pulse = 1;
      ripple.on = true;
      ripple.age = 0;
      ripple.x = pt.x;
      ripple.y = pt.y;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const ripplePush = (x: number, y: number): number => {
      if (!ripple.on) return 0;
      const k = clamp(ripple.age / ripple.dur, 0, 1);
      const rr = ease(k) * Math.hypot(W, slabH) * 0.6;
      const dx = x - ripple.x;
      const dy = y - ripple.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const band = 1 - Math.abs(d - rr) / 96;
      return band > 0 ? band * band * (1 - k) : 0;
    };

    const render = (dt: number) => {
      if (!W || !H) return;
      const follow = Math.min(1, dt * 9);
      pointer.x += (pointer.tx - pointer.x) * follow;
      pointer.y += (pointer.ty - pointer.y) * follow;
      pointer.pulse = Math.max(0, pointer.pulse - dt * 1.5);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);

      const oy = winTop;
      const yLo = oy - 120;
      const yHi = oy + H + 120;

      // 0 — aurora lights: one per project, the active one rising
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 3; k++) {
        const isActive = k === activeIdx;
        const base = slabH * (0.16 + 0.34 * k);
        const cy = base + Math.sin(t * 0.11 + k * 2.3) * slabH * 0.05;
        const cx = W * (0.18 + 0.34 * k) + Math.cos(t * 0.07 + k * 1.4) * W * 0.1;
        const rad = Math.max(W, slabH) * (isActive ? 0.6 : 0.48);
        if (cy + rad < yLo || cy - rad > yHi) continue;
        const level = (isActive ? 0.3 : 0.11) + 0.03 * Math.sin(t * 0.5 + k);
        ctx.globalAlpha = level;
        ctx.drawImage(GLOWS[k], cx - rad, cy - rad - oy, rad * 2, rad * 2);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

      // 1 — pointer light
      if (pointer.active) {
        ctx.globalCompositeOperation = "lighter";
        const rad = 320 + pointer.pulse * 140;
        ctx.globalAlpha = 0.09 + pointer.pulse * 0.13;
        ctx.drawImage(GLOWS[activeIdx], pointer.x - rad, pointer.y - oy - rad, rad * 2, rad * 2);
        ctx.globalCompositeOperation = "source-over";
      }

      // 2 — drifting dust
      const R = 180;
      for (let i = 0; i < motes.length; i++) {
        const M = motes[i];
        let sx = (M.bx * W + t * M.sp * M.z * 0.5) % W;
        if (sx < 0) sx += W;
        let sy = (M.by * slabH - t * M.sp * M.z * 0.35) % slabH;
        if (sy < 0) sy += slabH;
        if (sy - oy < -30 || sy - oy > H + 30) continue;
        sy += Math.sin(t * 0.4 + M.phase) * 10 * M.z;
        if (pointer.active) {
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const dd = Math.sqrt(d2) || 1;
            const kk = 1 - dd / R;
            const push = kk * kk * (28 + pointer.pulse * 44);
            sx += (dx / dd) * push;
            sy += (dy / dd) * push;
          }
        }
        let lit = 0;
        if (pointer.active) {
          const dd = Math.hypot(sx - pointer.x, sy - pointer.y) || 1;
          if (dd < R) {
            const kk = 1 - dd / R;
            lit = kk * kk;
          }
        }
        if (ripple.on) {
          const rp = ripplePush(sx, sy);
          if (rp > 0.01) {
            const ang = Math.atan2(sy - ripple.y, sx - ripple.x);
            sx += Math.cos(ang) * rp * 32;
            sy += Math.sin(ang) * rp * 32;
            if (rp > lit) lit = rp;
          }
        }
        const yy = sy - oy;
        if (yy < -24 || yy > H + 24) continue;
        const tw = 0.5 + 0.5 * Math.sin(t * M.tw + M.phase);
        const a = clamp((0.08 + 0.18 * tw) * (0.55 + 0.45 * M.z) + lit * 0.48, 0, 0.82);
        const s = M.size + lit * 1.1;
        ctx.globalAlpha = a;
        ctx.fillStyle = M.gold ? "rgb(240, 211, 145)" : "rgb(235, 235, 240)";
        ctx.fillRect(sx - s / 2, yy - s / 2, s, s);
      }
      ctx.globalAlpha = 1;

      // 3 — comet riding the slab's left edge at reading progress
      if (p > 0.008 && p < 0.995) {
        const trackX = 18;
        const trackTop = 90;
        const trackLen = Math.max(0, H - 180);
        const cy = trackTop + trackLen * p - oy + oy; // local: track is fixed inside the viewport canvas
        const tail = 90;
        const grad = ctx.createLinearGradient(0, cy - tail, 0, cy);
        grad.addColorStop(0, "rgba(217, 180, 106, 0)");
        grad.addColorStop(1, "rgba(240, 211, 145, 0.85)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(trackX, cy - tail);
        ctx.lineTo(trackX, cy);
        ctx.stroke();
        ctx.globalCompositeOperation = "lighter";
        const rad = 26;
        ctx.globalAlpha = 0.6;
        ctx.drawImage(GLOWS[activeIdx], trackX - rad, cy - rad, rad * 2, rad * 2);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgb(255, 248, 228)";
        ctx.beginPath();
        ctx.arc(trackX, cy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3b — cinematic letterbox along the bottom edge for the subtitle HUD
      {
        const band = 92;
        const fg = ctx.createLinearGradient(0, H - band, 0, H);
        fg.addColorStop(0, "rgba(4, 4, 5, 0)");
        fg.addColorStop(1, "rgba(4, 4, 5, 0.72)");
        ctx.fillStyle = fg;
        ctx.fillRect(0, H - band, W, band);
      }

      // 4 — click ring
      if (ripple.on) {
        const k = clamp(ripple.age / ripple.dur, 0, 1);
        const rr = ease(k) * Math.hypot(W, slabH) * 0.6;
        ctx.globalCompositeOperation = "lighter";
        for (let j = 0; j < 2; j++) {
          ctx.globalAlpha = (1 - k) * (j === 0 ? 0.5 : 0.22);
          ctx.strokeStyle = "rgb(240, 211, 145)";
          ctx.lineWidth = j === 0 ? 1.6 : 1;
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y - oy, rr * (j === 0 ? 1 : 0.82), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000));
      last = now;

      if (dt > 0.028) slow++;
      else slow = Math.max(0, slow - 1);
      if (slow > 45 && quality === 1) {
        quality = 0;
        slow = 0;
        layout();
      }

      t += dt;
      if (ripple.on) {
        ripple.age += dt;
        if (ripple.age > ripple.dur) ripple.on = false;
      }
      render(dt);
      raf = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || !active || document.hidden) return;
      running = true;
      last = performance.now();
      raf = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!running) return;
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };

    let ro: ResizeObserver | null = null;

    const enable = () => {
      if (active) return;
      active = true;
      hudEl = section.querySelector<HTMLElement>(".work-scene-hud");
      section.classList.add("is-live");
      layout();
      ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => layout()) : null;
      ro?.observe(section);
    };

    const disable = () => {
      if (!active) return;
      active = false;
      stop();
      ro?.disconnect();
      ro = null;
      if (spotRaf) {
        window.cancelAnimationFrame(spotRaf);
        spotRaf = 0;
      }
      section.classList.remove("is-live");
      delete section.dataset.activeTone;
      toneShown = -1;
      canvas.style.removeProperty("transform");
      canvas.style.removeProperty("width");
      canvas.style.removeProperty("height");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (hudEl) hudEl.style.removeProperty("transform");
      if (barRef.current) barRef.current.style.removeProperty("transform");
      if (progressRef.current) progressRef.current.style.removeProperty("--p");
      projectsEls.forEach((el) => {
        el.classList.remove("is-current");
        el.style.removeProperty("--scrub");
        el.style.removeProperty("--mx");
        el.style.removeProperty("--my");
      });
      chapterShown = -1;
      pctShown = -1;
      lastCanvasY = -1;
      winTop = 0;
      pointer.active = false;
    };

    const applyMode = () => {
      const ok = mqWide.matches && !mqReduce.matches;
      if (ok) enable();
      else disable();
    };

    const onResize = () => {
      if (active) layout();
    };
    const onVisibility = () => {
      if (!active) return;
      if (document.hidden) stop();
      else read();
    };

    applyMode();
    mqReduce.addEventListener("change", applyMode);
    mqWide.addEventListener("change", applyMode);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disable();
      mqReduce.removeEventListener("change", applyMode);
      mqWide.removeEventListener("change", applyMode);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", read);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("blur", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const first = projects[0];

  return (
    <>
      <canvas ref={canvasRef} className="work-scene-canvas" aria-hidden="true" />
      <span className="work-scene-scrim" aria-hidden="true" />
      <span className="work-scene-progress" aria-hidden="true" ref={barRef}>
        <i ref={progressRef} />
      </span>
      <span className="work-scene-hud" aria-hidden="true">
        <b ref={chapterRef}>
          {first.index} — {first.title}
        </b>
        <i ref={pctRef}>0%</i>
      </span>
    </>
  );
}
