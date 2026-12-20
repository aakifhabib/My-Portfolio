"use client";

import { useEffect, useRef } from "react";
import { journey } from "@/lib/content";

/**
 * Journey scene — "the ascent".
 *
 * A canvas film that runs INSIDE the Journey slab, behind the real DOM copy:
 *
 *   - a constellation thread links the four chapter chips down the timeline,
 *     then snakes through the six toolkit groups (right-to-left on the first
 *     row, down and left-to-right on the second). The guide path is a faint
 *     dotted line; it lights up in gold as scroll progress `p` travels the
 *     thread, and a comet head rides the leading edge.
 *   - each node is a small pulsing star; the timeline rail that runs through
 *     the chapter chips fills in step with the reading focus line, and the
 *     chips ignite as the rail reaches them.
 *   - rising gold/silver motes drift up the whole slab (the "ascent"), wrapped
 *     in the slab's own coordinate space so they scroll with the content.
 *   - three slow nebula glows breathe behind everything.
 *   - the pointer parts and lights the motes and the nodes, leaves a soft
 *     gold light, and a click sends an expanding ring through the field.
 *   - a mono HUD (chapter + percent) sits at the viewport's bottom-right for
 *     as long as the slab is on screen, and a 2px gold progress hairline runs
 *     along the slab's top edge.
 *
 * The DOM is the source of truth: none of the Journey copy depends on the
 * canvas, and the scene only switches on (`.is-live` on the section) on
 * desktop widths with motion allowed. Phones and reduced-motion visitors get
 * the plain, readable layout. Every frame is a pure function of scroll
 * progress and time, so scrolling back plays the thread in reverse.
 */

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function hashInt(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}
/** Deterministic 0..1 hash for a particle index / salt. */
const h01 = (i: number, salt: number) => (hashInt(i * 2654435761, salt * 97, 13) >>> 8) / 16777216;

type Anchor = { x: number; y: number };
type Particle = { bx: number; by: number; z: number; sp: number; size: number; phase: number; tw: number; gold: boolean };

function makeGlow(r: number, g: number, b: number): HTMLCanvasElement {
  const size = 256;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const c = cv.getContext("2d");
  if (c) {
    const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.85)`);
    grad.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.32)`);
    grad.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, 0.08)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
  }
  return cv;
}

export default function JourneyScene() {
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

    const GOLD = makeGlow(240, 211, 145);
    const STEEL = makeGlow(159, 180, 201);

    let active = false;
    let running = false;
    let raf = 0;
    let last = 0;
    let t = 0;
    let dpr = 1;
    let W = 0; // slab width (css px)
    let H = 0; // visible window height (canvas css height)
    let slabH = 0; // whole slab height
    let vh = 0;
    let winTop = 0; // where the canvas sits inside the slab
    let p = 0;
    let quality = 1;
    let slow = 0;

    let anchors: Anchor[] = [];
    let chain: Anchor[] = [];
    let itemCenters: number[] = [];
    let items: HTMLElement[] = [];
    let toolkitY = 0;
    let railTop = 0;
    let railBot = 0;

    let railEl: HTMLElement | null = null;
    let hudEl: HTMLElement | null = null;
    let chapterShown = -1;
    let pctShown = -1;
    let lastCanvasY = -1;

    const pointer = { active: false, tx: 0, ty: 0, x: 0, y: 0, pulse: 0 };
    const ripple = { on: false, age: 0, x: 0, y: 0, dur: 0.95 };

    let particles: Particle[] = [];
    const buildParticles = () => {
      const N = quality ? 140 : 80;
      particles = new Array(N);
      for (let i = 0; i < N; i++) {
        const z = 0.35 + h01(i, 3) * 0.65;
        particles[i] = {
          bx: h01(i, 1),
          by: h01(i, 2),
          z,
          sp: 6 + h01(i, 4) * 22,
          size: (0.7 + h01(i, 5) * 1.7) * (0.6 + 0.4 * z),
          phase: h01(i, 6) * Math.PI * 2,
          tw: 0.5 + h01(i, 7) * 1.6,
          gold: h01(i, 8) > 0.6,
        };
      }
    };

    /* ---- measuring the DOM anchors ---------------------------------------- */

    const measure = () => {
      // Layout offsets (not bounding boxes) ignore the reveal/tilt transforms on
      // the timeline rows and chips, so the rail and thread anchor to where the
      // elements actually sit.
      const offsetIn = (el: HTMLElement, root: HTMLElement) => {
        let x = 0;
        let y = 0;
        let cur: HTMLElement | null = el;
        while (cur && cur !== root) {
          x += cur.offsetLeft;
          y += cur.offsetTop;
          cur = cur.offsetParent as HTMLElement | null;
        }
        return { x, y };
      };
      const centerOf = (el: HTMLElement): Anchor => {
        const o = offsetIn(el, section);
        return { x: o.x + el.offsetWidth / 2, y: o.y + el.offsetHeight / 2 };
      };

      const chapterEls = Array.from(section.querySelectorAll<HTMLElement>(".timeline-item .n"));
      const toolEls = Array.from(section.querySelectorAll<HTMLElement>(".toolkit-col .n"));
      anchors = chapterEls.map(centerOf);
      const k = toolEls.map(centerOf);
      // snake through the toolkit: row 1 right-to-left, then row 2 left-to-right
      const snake = k.length >= 6 ? [k[2], k[1], k[0], k[3], k[4], k[5]] : k.slice();
      chain = [...anchors, ...snake];

      const toolkit = section.querySelector<HTMLElement>(".toolkit");
      toolkitY = toolkit ? offsetIn(toolkit, section).y : slabH;

      items = Array.from(section.querySelectorAll<HTMLElement>(".timeline-item"));
      // the rail threads the chapter chips: its ends are the first and last chip
      itemCenters = anchors.map((a) => a.y);

      const wrap = section.querySelector<HTMLElement>(".timeline-wrap");
      const rail = wrap?.querySelector<HTMLElement>(".timeline-rail") ?? null;
      railEl = rail;
      if (wrap && rail && anchors.length) {
        const wo = offsetIn(wrap, section);
        const first = anchors[0];
        const lastA = anchors[anchors.length - 1];
        railTop = first.y;
        railBot = lastA.y;
        rail.style.left = `${(first.x - wo.x).toFixed(1)}px`;
        rail.style.top = `${(first.y - wo.y).toFixed(1)}px`;
        rail.style.height = `${Math.max(0, lastA.y - first.y).toFixed(1)}px`;
      }
    };

    /* ---- layout ------------------------------------------------------------ */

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
      buildParticles();
      measure();
      read();
    };

    /* ---- scroll: progress, rail, HUD, run/pause --------------------------- */

    const read = () => {
      if (!active || document.hidden) return;
      const sr = section.getBoundingClientRect();
      vh = window.innerHeight;
      const nextWinTop = clamp(-sr.top, 0, Math.max(0, slabH - H));
      if (Math.abs(nextWinTop - winTop) > 0.01) {
        const d = nextWinTop - winTop;
        // keep the pointer light under the cursor as the canvas pans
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

      // the reading focus line, in slab coordinates
      const focusY = winTop + H * 0.56;

      // timeline rail
      const rail = railEl;
      if (rail) {
        const rp = clamp((focusY - railTop) / Math.max(1, railBot - railTop), 0, 1);
        rail.style.setProperty("--rail", rp.toFixed(4));
        rail.style.setProperty("--rail-on", rp > 0.002 ? "1" : "0");
      }
      for (let i = 0; i < items.length; i++) {
        items[i].classList.toggle("is-on", focusY >= itemCenters[i]);
      }

      // HUD
      if (chapterRef.current) {
        let stage: number;
        let label: string;
        if (focusY >= toolkitY) {
          stage = 99;
          label = "The toolkit";
        } else {
          let idx = 0;
          for (let i = 0; i < itemCenters.length; i++) if (focusY >= itemCenters[i]) idx = i;
          stage = idx;
          const step = journey[idx] ?? journey[0];
          label = `${step.index} — ${step.title}`;
        }
        if (stage !== chapterShown) {
          chapterShown = stage;
          chapterRef.current.textContent = label;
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

    /* ---- pointer ----------------------------------------------------------- */

    const toSlab = (clientX: number, clientY: number) => {
      const sr = section.getBoundingClientRect();
      return { x: clientX - sr.left - section.clientLeft, y: clientY - sr.top - section.clientTop };
    };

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

    const onPointerMove = (event: PointerEvent) => {
      if (!active || event.pointerType === "touch") return;
      const pt = toSlab(event.clientX, event.clientY);
      const inside = pt.x > -80 && pt.y > -80 && pt.x < W + 80 && pt.y < slabH + 80;
      pointer.active = inside;
      if (!inside) return;
      pointer.tx = pt.x;
      pointer.ty = pt.y;
      const target = event.target as Element | null;
      const card = target?.closest<HTMLElement>(".stat, .timeline-item, .toolkit-col");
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

    /* ---- drawing ----------------------------------------------------------- */

    const ripplePush = (x: number, y: number): number => {
      if (!ripple.on) return 0;
      const k = clamp(ripple.age / ripple.dur, 0, 1);
      const rr = ease(k) * Math.hypot(W, slabH) * 0.6;
      const dx = x - ripple.x;
      const dy = y - ripple.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const band = 1 - Math.abs(d - rr) / 90;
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

      const oy = winTop; // slab y → local y
      const yLo = oy - 80;
      const yHi = oy + H + 80;

      // 0 — slow nebula glows drifting in slab space
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 3; k++) {
        const cx = W * (0.26 + 0.3 * k) + Math.sin(t * 0.05 + k * 2.1) * W * 0.07;
        const cy = slabH * (0.14 + 0.3 * k) + Math.cos(t * 0.06 + k * 1.7) * slabH * 0.05;
        const rad = Math.max(W, slabH) * 0.5;
        if (cy + rad < yLo || cy - rad > yHi) continue;
        ctx.globalAlpha = (k === 1 ? 0.085 : 0.105) + 0.02 * Math.sin(t * 0.4 + k);
        ctx.drawImage(k === 1 ? STEEL : GOLD, cx - rad, cy - rad - oy, rad * 2, rad * 2);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

      // 1 — the constellation thread
      if (chain.length > 1) {
        const n = chain.length - 1;
        ctx.lineCap = "round";

        // dotted guide path
        ctx.beginPath();
        for (let i = 0; i < chain.length; i++) {
          const a = chain[i];
          if (i === 0) ctx.moveTo(a.x, a.y - oy);
          else ctx.lineTo(a.x, a.y - oy);
        }
        ctx.strokeStyle = "rgba(240, 211, 145, 0.085)";
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 7]);
        ctx.stroke();
        ctx.setLineDash([]);

        // lit segments, drawn as the scroll progress travels the thread
        for (let i = 0; i < n; i++) {
          const a = chain[i];
          const b = chain[i + 1];
          const pk = ease(seg(p, i / n, (i + 1) / n));
          if (pk <= 0.002) continue;
          const ay = a.y - oy;
          const by = b.y - oy;
          if (Math.max(ay, by) < -40 || Math.min(ay, by) > H + 40) continue;
          const ex = a.x + (b.x - a.x) * pk;
          const ey = ay + (by - ay) * pk;
          const grad = ctx.createLinearGradient(a.x, ay, ex, ey);
          grad.addColorStop(0, "rgba(217, 180, 106, 0.2)");
          grad.addColorStop(1, "rgba(240, 211, 145, 0.78)");
          ctx.strokeStyle = grad;
          ctx.globalAlpha = 0.09;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(a.x, ay);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(a.x, ay);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }

        // star nodes
        for (let i = 0; i < chain.length; i++) {
          const node = chain[i];
          const ny = node.y - oy;
          if (ny < -60 || ny > H + 60) continue;
          const reached = ease(seg(p, i / n, i / n + 0.045));
          const pulse = 0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.3);
          let near = 0;
          if (pointer.active) {
            const d = Math.hypot(node.x - pointer.x, node.y - pointer.y);
            near = clamp(1 - d / 190, 0, 1);
            near *= near;
          }
          ctx.globalCompositeOperation = "lighter";
          const rad = 22 + pulse * 6 + near * 34;
          ctx.globalAlpha = 0.14 + reached * 0.32 + near * 0.4;
          ctx.drawImage(GOLD, node.x - rad, ny - rad, rad * 2, rad * 2);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 0.35 + reached * 0.6 + near * 0.4;
          ctx.fillStyle = reached > 0.6 ? "rgb(246, 226, 170)" : "rgba(220, 200, 160, 0.8)";
          const r = (i < anchors.length ? 2.6 : 1.9) + near * 1.6;
          ctx.beginPath();
          ctx.arc(node.x, ny, r, 0, Math.PI * 2);
          ctx.fill();
          if (reached > 0.2) {
            ctx.globalAlpha = (0.22 + 0.24 * pulse) * reached;
            ctx.strokeStyle = "rgba(240, 211, 145, 0.9)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(node.x, ny, 6 + pulse * 3 + ((t * 14 + i * 7) % 16), 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // comet head riding the thread at progress p
        if (p > 0.001 && p < 0.999) {
          const f = p * n;
          const k = Math.min(n - 1, Math.floor(f));
          const frac = f - k;
          const a = chain[k];
          const b = chain[k + 1];
          const cx = a.x + (b.x - a.x) * frac;
          const cy = a.y + (b.y - a.y) * frac - oy;
          if (cy > -120 && cy < H + 120) {
            ctx.globalCompositeOperation = "lighter";
            const rad = 46 + pointer.pulse * 26;
            ctx.globalAlpha = 0.52;
            ctx.drawImage(GOLD, cx - rad, cy - rad, rad * 2, rad * 2);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.fillStyle = "rgb(255, 248, 228)";
            ctx.beginPath();
            ctx.arc(cx, cy, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 2 — pointer light
      if (pointer.active) {
        ctx.globalCompositeOperation = "lighter";
        const rad = 300 + pointer.pulse * 120;
        ctx.globalAlpha = 0.085 + pointer.pulse * 0.12;
        ctx.drawImage(GOLD, pointer.x - rad, pointer.y - oy - rad, rad * 2, rad * 2);
        ctx.globalCompositeOperation = "source-over";
      }

      // 3 — rising motes
      const R = 190;
      for (let i = 0; i < particles.length; i++) {
        const P = particles[i];
        let sy = (P.by * slabH - t * P.sp * P.z) % slabH;
        if (sy < 0) sy += slabH;
        if (sy - oy < -24 || sy - oy > H + 24) continue;
        let sx = P.bx * W + Math.sin(t * 0.35 + P.phase) * 14 * P.z;
        if (pointer.active) {
          sx += (pointer.x - W / 2) * 0.008 * P.z;
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const dd = Math.sqrt(d2) || 1;
            const kk = 1 - dd / R;
            const push = kk * kk * (34 + pointer.pulse * 46);
            sx += (dx / dd) * push;
            sy += (dy / dd) * push;
          }
        }
        let lit = 0;
        if (pointer.active) {
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const dd = Math.hypot(dx, dy) || 1;
          if (dd < R) {
            const kk = 1 - dd / R;
            lit = kk * kk;
          }
        }
        if (ripple.on) {
          const rp = ripplePush(sx, sy);
          if (rp > 0.01) {
            const ang = Math.atan2(sy - ripple.y, sx - ripple.x);
            sx += Math.cos(ang) * rp * 34;
            sy += Math.sin(ang) * rp * 34;
            if (rp > lit) lit = rp;
          }
        }
        const yy = sy - oy;
        if (yy < -24 || yy > H + 24) continue;
        const tw = 0.5 + 0.5 * Math.sin(t * P.tw + P.phase);
        const a = clamp((0.12 + 0.26 * tw) * (0.55 + 0.45 * P.z) + lit * 0.5, 0, 0.88);
        const s = P.size + lit * 1.2;
        ctx.globalAlpha = a;
        ctx.fillStyle = P.gold ? "rgb(240, 211, 145)" : "rgb(235, 235, 240)";
        ctx.fillRect(sx - s / 2, yy - s / 2, s, s);
      }
      ctx.globalAlpha = 1;

      // 3b — cinematic letterbox: a soft darkening band along the bottom edge
      // so the subtitle HUD reads cleanly over the film.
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
        const rx = ripple.x;
        const ry = ripple.y - oy;
        ctx.globalCompositeOperation = "lighter";
        for (let j = 0; j < 2; j++) {
          ctx.globalAlpha = (1 - k) * (j === 0 ? 0.5 : 0.22);
          ctx.strokeStyle = "rgb(240, 211, 145)";
          ctx.lineWidth = j === 0 ? 1.6 : 1;
          ctx.beginPath();
          ctx.arc(rx, ry, rr * (j === 0 ? 1 : 0.82), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
    };

    /* ---- loop -------------------------------------------------------------- */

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

    /* ---- lifecycle ---------------------------------------------------------- */

    let ro: ResizeObserver | null = null;

    const enable = () => {
      if (active) return;
      active = true;
      hudEl = section.querySelector<HTMLElement>(".journey-scene-hud");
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
      canvas.style.removeProperty("transform");
      canvas.style.removeProperty("width");
      canvas.style.removeProperty("height");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (hudEl) hudEl.style.removeProperty("transform");
      if (barRef.current) barRef.current.style.removeProperty("transform");
      if (progressRef.current) progressRef.current.style.removeProperty("--p");
      const rail = railEl;
      if (rail) {
        rail.style.removeProperty("--rail");
        rail.style.removeProperty("--rail-on");
        rail.style.removeProperty("left");
        rail.style.removeProperty("top");
        rail.style.removeProperty("height");
      }
      items.forEach((it) => it.classList.remove("is-on"));
      items.forEach((it) =>
        ["--mx", "--my"].forEach((k) => {
          it.style.removeProperty(k);
        }),
      );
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

  const first = journey[0];

  return (
    <>
      <canvas ref={canvasRef} className="journey-scene-canvas" aria-hidden="true" />
      <span className="journey-scene-scrim" aria-hidden="true" />
      <span className="journey-scene-progress" aria-hidden="true" ref={barRef}>
        <i ref={progressRef} />
      </span>
      <span className="journey-scene-hud" aria-hidden="true">
        <b ref={chapterRef}>
          {first.index} — {first.title}
        </b>
        <i ref={pctRef}>0%</i>
      </span>
    </>
  );
}
