"use client";

import { useEffect, useRef } from "react";
import { ABOUT_CTA, ABOUT_NOTES, ABOUT_PORTRAIT, ABOUT_SENTENCE } from "@/lib/about-scene";
import { ArrowUpRight } from "@/components/icons";

/**
 * About scene — the "sentence → field → portrait" scroll piece.
 *
 *  Architecture (same contract as before):
 *   1. The DOM is the source of truth. The sentence, the four notes and the
 *      CTA are real HTML, so the page reads and works with JS off, with
 *      reduced motion and on phones.
 *   2. On a desktop-width screen with motion allowed the section becomes one
 *      pinned viewport (`position: sticky`). A canvas takes over and drives
 *      the whole film from scroll progress `p` (0..1):
 *
 *        p 0.00–0.12  the sentence, each letter warming from left to right
 *        p 0.11–0.44  every letter breaks free as its own particle, splits
 *                     into red/green/blue ghosts and arcs into a lattice
 *        p 0.26–0.47  the lattice breathes as a wave field; the pointer parts
 *                     it, lights it and pushes it like water
 *        p 0.29–0.65  the four notes rise in, tilted in 3D, then leave
 *        p 0.47–0.84  the particles fly to their pixel and assemble the
 *                     halftone portrait (top-down, staggered, arcing)
 *        p 0.85–1.00  portrait settles: slow breath, a scan band sweeping
 *                     down it, twinkles, pointer parallax, CTA returns
 *
 *   3. When the canvas takes over the visible DOM copy is folded into a
 *      screen-reader-only node — never removed — so the text stays in the
 *      document and assistive tech still reads the About in full.
 *
 * Everything on screen comes from the site's own About copy — no new facts.
 * Every frame is a pure function of scroll progress and time, so scrubbing
 * backwards plays the film in reverse with no state to reset.
 */

const SANS_STACK = '"Instrument Sans Variable", "Instrument Sans", system-ui, sans-serif';

const CHAPTERS = ["01 — The sentence", "02 — The field", "03 — The portrait"];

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

type Pt = { x: number; y: number; w: number };
type Letter = { ch: string; x: number; y: number; w: number; u: number };
type Particle = {
  ch: string;
  lx: number;
  ly: number;
  hasLetter: boolean;
  gx: number;
  gy: number;
  nx: number;
  ny: number;
  pw: number;
  h1: number;
  h2: number;
  u: number;
};

export default function AboutScene() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fragRefs = useRef<(HTMLElement | null)[]>([]);
  const ctaRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLElement>(null);
  const chapterRef = useRef<HTMLElement>(null);
  const pctRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqWide = window.matchMedia("(min-width: 901px)");

    let active = false;
    let running = false;
    let inView = true;
    let raf = 0;
    let last = 0;
    let t = 0;
    let dpr = 1;
    let W = 0;
    let H = 0;
    let p = 0;
    let pinOffset = 0;

    let fontSize = 48;
    let lineH = 54;
    let textX = 0;
    let textY = 0;

    let letters: Letter[] = [];
    let candidates: Pt[] | null = null;
    let hasPortrait = false;
    let particles: Particle[] = [];
    let letterCount = 0;

    // Adaptive quality: one-way drop to a lighter field if frames run slow.
    let quality = 1;
    let slow = 0;

    const pointer = { active: false, tx: 0, ty: 0, x: 0, y: 0, pulse: 0 };
    // click ripple on the stage (expanding ring that pushes particles)
    const ripple = { on: false, age: 0, x: 0, y: 0, dur: 0.85 };
    // scroll-velocity smear: how fast the runway is being scrubbed, smoothed
    let vel = 0;
    let velSmooth = 0;
    let lastScrolled = 0;
    let lastReadAt = 0;
    let chapterShown = -1;
    let pctShown = -1;

    /* ---- glow sprite (additive light for heads / pointer / hotspots) ------ */

    let glow: HTMLCanvasElement | null = null;
    const buildGlow = () => {
      const size = 256;
      const cv = document.createElement("canvas");
      cv.width = size;
      cv.height = size;
      const c = cv.getContext("2d");
      if (!c) return;
      const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, "rgba(240, 211, 145, 0.75)");
      g.addColorStop(0.24, "rgba(240, 211, 145, 0.28)");
      g.addColorStop(0.58, "rgba(217, 180, 106, 0.07)");
      g.addColorStop(1, "rgba(217, 180, 106, 0)");
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      glow = cv;
    };
    buildGlow();

    /* ---- text layout: one glyph record per letter ------------------------- */

    const layoutText = () => {
      ctx.font = `500 ${fontSize}px ${SANS_STACK}`;
      const maxW = Math.min(W - clamp(W * 0.044, 20, 72) * 2, 1180);
      const hang = Math.round(fontSize * 2.6);
      const spaceW = ctx.measureText(" ").width;
      const out: Letter[] = [];
      let x = hang;
      let y = 0;
      const words = ABOUT_SENTENCE.split(/\s+/);
      for (const word of words) {
        let wordW = 0;
        const chars: { ch: string; w: number }[] = [];
        for (const ch of word) {
          const w = ctx.measureText(ch).width;
          chars.push({ ch, w });
          wordW += w;
        }
        if (x > 0 && x + wordW > maxW) {
          x = 0;
          y += lineH;
        }
        let cx = x;
        for (const c of chars) {
          out.push({ ch: c.ch, x: cx, y, w: c.w, u: 0 });
          cx += c.w;
        }
        x = cx + spaceW;
      }
      for (let i = 0; i < out.length; i++) {
        out[i].u = out.length > 1 ? i / (out.length - 1) : 0;
      }
      letters = out;
    };

    /* ---- portrait → candidate dots (sampled once, rescaled per build) ----- */

    const img = new Image();
    img.decoding = "async";

    const buildCandidates = () => {
      if (!img.complete || !img.naturalWidth) return;
      const MAX = 140;
      const scale = MAX / Math.max(img.naturalWidth, img.naturalHeight);
      const ow = Math.max(1, Math.round(img.naturalWidth * scale));
      const oh = Math.max(1, Math.round(img.naturalHeight * scale));
      const off = document.createElement("canvas");
      off.width = ow;
      off.height = oh;
      const oc = off.getContext("2d", { willReadFrequently: true });
      if (!oc) return;
      oc.drawImage(img, 0, 0, ow, oh);
      let data: Uint8ClampedArray;
      try {
        data = oc.getImageData(0, 0, ow, oh).data;
      } catch {
        return;
      }
      // The portrait is a dark-suited subject on a light studio backdrop, so
      // the figure is whatever differs from the backdrop: sample the corner
      // colour and keep the pixels far enough from it (suit, hair, face),
      // weighted by how far they are — the suit is dense, skin is light.
      const corner = [data[0], data[1], data[2]];
      const corner2 = [data[(ow - 1) * 4], data[(ow - 1) * 4 + 1], data[(ow - 1) * 4 + 2]];
      const bg = [
        (corner[0] + corner2[0]) / 2,
        (corner[1] + corner2[1]) / 2,
        (corner[2] + corner2[2]) / 2,
      ];
      const pts: Pt[] = [];
      for (let i = 0; i < ow * oh; i++) {
        const k = i * 4;
        const a = data[k + 3];
        if (a < 70) continue;
        const lum = (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2]) / 255;
        const dr = data[k] - bg[0];
        const dg = data[k + 1] - bg[1];
        const db = data[k + 2] - bg[2];
        const dist = Math.sqrt(dr * dr + dg * dg + db * db) / 255;
        if (dist > 0.16 && lum < 0.74) {
          const ink = clamp((0.74 - lum) / 0.62, 0.22, 1);
          pts.push({ x: (i % ow) / ow, y: Math.floor(i / ow) / oh, w: ink });
        }
      }
      pts.sort((a, b) => a.y - b.y);
      candidates = pts;
      if (active && W > 0) {
        // The sentence is already on screen from the letter-only field; now
        // that the portrait has decoded, rebuild the targets and repaint.
        buildField();
        render(0.016);
      }
    };
    img.addEventListener("load", buildCandidates);

    /* ---- the particle field: portrait subset + lattice targets ------------ */

    const buildField = () => {
      if (!W || !H || !letters.length) return;
      const cand = candidates;
      hasPortrait = !!cand && cand.length > 0;

      // With a portrait: N = min(candidates, target) particles. Without one
      // (image still loading / blocked): one particle per letter, so the
      // sentence itself is painted immediately and the field still forms.
      const target = quality ? 3400 : 1900;
      let N: number;
      const chosen: Pt[] = [];
      if (hasPortrait && cand) {
        N = Math.min(cand.length, target);
        if (cand.length > N) {
          const step = cand.length / N;
          for (let j = 0; j < N; j++) chosen.push(cand[Math.floor(j * step)]);
        } else {
          for (let j = 0; j < cand.length; j++) chosen.push(cand[j]);
        }
      } else {
        N = letters.length;
      }

      const gap = Math.sqrt((W * H * 0.8) / N);
      const cols = Math.max(1, Math.round(W / gap));
      const rows = Math.ceil(N / cols);
      const x0 = (W - cols * gap) / 2 + gap / 2;
      const y0 = (H - rows * gap) / 2 + gap / 2;

      particles = new Array(N);
      for (let i = 0; i < N; i++) {
        const c = hasPortrait ? chosen[i] : null;
        const letter = i < letters.length ? letters[i] : null;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const jx = (h01(i, 1) - 0.5) * gap * 0.4;
        const jy = (h01(i, 2) - 0.5) * gap * 0.4;
        particles[i] = {
          ch: letter ? letter.ch : "",
          lx: letter ? textX + letter.x + letter.w / 2 : 0,
          ly: letter ? textY + letter.y + fontSize * 0.5 : 0,
          hasLetter: !!letter,
          gx: x0 + col * gap + jx,
          gy: y0 + row * gap + jy,
          nx: c ? c.x : (col + 0.5) / cols,
          ny: c ? c.y : (row + 0.5) / rows,
          pw: c ? c.w : 0.5,
          h1: h01(i, 3),
          h2: h01(i, 4),
          u: letter ? letter.u : 1,
        };
      }
      letterCount = Math.min(letters.length, N);
    };

    /* ---- geometry --------------------------------------------------------- */

    const portraitBox = () => {
      const h = Math.min(H * 0.64, W * 0.58);
      return { x: (W - h) / 2, y: (H - h) / 2 - H * 0.03, h };
    };

    /* ---- drawing ---------------------------------------------------------- */

    /** Outward push from the active click ripple at (x, y), 0..1-ish. */
    const ripplePush = (x: number, y: number): number => {
      if (!ripple.on) return 0;
      const k = ripple.age / ripple.dur;
      const rr = k * Math.hypot(W, H) * 0.55;
      const dx = x - ripple.x;
      const dy = y - ripple.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const band = 1 - Math.abs(d - rr) / 78;
      return band > 0 ? band * band * (1 - k) : 0;
    };

    // Deterministic ambient dust: 90 motes drifting slowly, parallax-tinted by
    // pointer position, twinkling. Purely decorative depth for every phase.
    const DUST = 90;
    const drawDust = (settleK: number) => {
      const dustLevel = 0.55 + 0.45 * (1 - settleK);
      for (let i = 0; i < DUST; i++) {
        const bx = h01(i * 7 + 3, 11);
        const by = h01(i * 7 + 4, 12);
        const sp = 0.004 + h01(i, 13) * 0.012;
        const tw = 0.5 + 0.5 * Math.sin(t * (0.5 + h01(i, 14) * 0.9) + i);
        let x = ((bx + t * sp) % 1) * W;
        let y = ((by + t * sp * 0.35 + Math.sin(t * 0.3 + i) * 0.004) % 1) * H;
        if (pointer.active) {
          x += (pointer.x - W / 2) * 0.004;
          y += (pointer.y - H / 2) * 0.004;
        }
        const s = 0.8 + h01(i, 15) * 1.4;
        ctx.globalAlpha = (0.06 + 0.1 * tw) * dustLevel;
        ctx.fillStyle = h01(i, 16) > 0.72 ? "#f0d391" : "#e9e9ec";
        ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    };

    const render = (dt: number) => {
      if (!W || !H) return;

      // Frictionless pointer smoothing so the field moves like a fluid.
      const follow = Math.min(1, dt * 9);
      pointer.x += (pointer.tx - pointer.x) * follow;
      pointer.y += (pointer.ty - pointer.y) * follow;
      pointer.pulse = Math.max(0, pointer.pulse - dt * 1.4);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);

      const warm = ease(seg(p, 0, 0.1));
      const settle = ease(seg(p, 0.84, 0.96));
      const scanY = (((t * 0.17) % 1.35) - 0.18) * H;

      // 0 — pointer spotlight on the field (additive, soft)
      if (pointer.active && glow && p > 0.08 && p < 0.9) {
        const r = 560 + pointer.pulse * 220;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (0.16 + pointer.pulse * 0.22) * (1 - settle * 0.5);
        ctx.drawImage(glow, pointer.x - r / 2, pointer.y - r / 2, r, r);
        ctx.globalCompositeOperation = "source-over";
      }

      // 0b — ambient dust: a slow starfield behind everything, so the stage has
      //      depth in every phase (and the portrait sits in space, not a void)
      drawDust(settle);

      // 0c — soft halo behind the assembling portrait so the figure has depth
      if (hasPortrait && settle > 0.01 && glow) {
        const box = portraitBox();
        const r = box.h * 1.5;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.1 * settle;
        ctx.drawImage(glow, W / 2 - r / 2, box.y + box.h * 0.4 - r / 2, r, r);
        ctx.globalCompositeOperation = "source-over";
      }

      // 1 — the sentence as individual letters
      if (p < 0.47 && letterCount > 0) {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < letterCount; i++) {
          const P = particles[i];
          const u = P.u;
          const rest = 0.44 + 0.2 * (1 - u);
          const k = clamp(warm * 1.5 - u * 0.5, 0, 1);
          const baseAlpha = rest + (1 - rest) * k;
          const dk = ease(seg(p, 0.115 + u * 0.16, 0.115 + u * 0.16 + 0.17));
          const alpha = baseAlpha * (1 - dk);
          if (alpha <= 0.012) continue;

          // grid target (with the wave + pointer parting)
          let rx = P.gx;
          let ry = P.gy + Math.sin(P.gx * 0.013 + t * 1.25) * 8 + Math.cos(P.gy * 0.021 - t * 0.85) * 5;
          if (pointer.active) {
            const dx = rx - pointer.x;
            const dy = ry - pointer.y;
            const d2 = dx * dx + dy * dy;
            const R = 190;
            if (d2 < R * R) {
              const dd = Math.sqrt(d2) || 1;
              const kk = 1 - dd / R;
              const push = kk * kk * (44 + pointer.pulse * 60);
              rx += (dx / dd) * push;
              ry += (dy / dd) * push;
            }
          }

          const arc = Math.sin(dk * Math.PI);
          let x = P.lx + (rx - P.lx) * dk;
          const y = P.ly + (ry - P.ly) * dk - arc * (26 + P.h1 * 52);
          x += Math.sin(dk * Math.PI * 2) * (P.h2 - 0.5) * 16;

          const scale = 1 - dk * 0.42;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(scale, scale);
          ctx.font = `500 ${fontSize}px ${SANS_STACK}`;

          const smear = Math.min(1, velSmooth * 0.05);
          if (smear > 0.02) {
            // fast scrub: a faint vertical ghost trails the glyph
            ctx.globalAlpha = alpha * 0.3 * smear;
            ctx.fillStyle = "rgb(217, 180, 106)";
            ctx.fillText(P.ch, 0, smear * 14);
            ctx.fillText(P.ch, 0, -smear * 10);
          }

          if (arc > 0.06) {
            // chromatic split while a letter is between states
            const off = arc * 5.5;
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = alpha * 0.5;
            ctx.fillStyle = "rgb(255,74,96)";
            ctx.fillText(P.ch, -off, 0);
            ctx.fillStyle = "rgb(74,255,142)";
            ctx.fillText(P.ch, 0, 0);
            ctx.fillStyle = "rgb(96,146,255)";
            ctx.fillText(P.ch, off, 0);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = alpha;
            ctx.fillStyle = "rgb(234,235,239)";
            ctx.fillText(P.ch, 0, 0);
          } else {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = "rgb(234,235,239)";
            ctx.fillText(P.ch, 0, 0);
          }
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // 2 — the field: lattice dots that gather into the portrait
      if (particles.length && p > 0.1) {
        const box = portraitBox();
        const par = settle * 0.012;
        const parX = pointer.active ? (pointer.x - W / 2) * par : 0;
        const parY = pointer.active ? (pointer.y - H / 2) * par : 0;
        const breathe = settle * 0.1 * Math.sin(t * 1.6);
        ctx.fillStyle = "#e9e9ec";

        for (let i = 0; i < particles.length; i++) {
          const P = particles[i];

          // when this particle leaves its letter (or fades in from the grid)
          const appear = P.hasLetter
            ? ease(seg(p, 0.115 + P.u * 0.16, 0.115 + P.u * 0.16 + 0.17))
            : ease(seg(p, 0.27 + P.h1 * 0.06, 0.37 + P.h2 * 0.06));
          if (appear <= 0.001) continue;

          // gather progress — head of the portrait forms first (top-down).
          // Without a decoded portrait the field simply stays a lattice.
          const delay = P.ny * 0.5 + P.h1 * 0.08;
          const gk = hasPortrait ? ease(seg(p, 0.47 + delay * 0.28, 0.47 + delay * 0.28 + 0.19)) : 0;

          // grid position: wave + pointer parting
          let rx = P.gx;
          let ry = P.gy + Math.sin(P.gx * 0.013 + t * 1.25) * 8 + Math.cos(P.gy * 0.021 - t * 0.85) * 5;
          let near = 0;
          if (pointer.active) {
            const dx = rx - pointer.x;
            const dy = ry - pointer.y;
            const d2 = dx * dx + dy * dy;
            const R = 240;
            if (d2 < R * R) {
              const dd = Math.sqrt(d2) || 1;
              const kk = 1 - dd / R;
              near = kk * kk;
              const push = kk * kk * (64 + pointer.pulse * 90);
              rx += (dx / dd) * push;
              ry += (dy / dd) * push;
            }
          }

          // portrait position: parallax + breathing, then the pointer and a
          // click ring part the assembled figure the same way they part the grid
          let tx = box.x + P.nx * box.h + parX;
          let ty = box.y + P.ny * box.h + parY + Math.sin(t * 1.5 + P.nx * 15) * 2.4 * settle;
          tx += Math.sin(t * 1.3 + P.ny * 12) * 1.8 * settle;
          let lit = 0;
          if (gk > 0.5) {
            if (pointer.active) {
              const ddx = tx - pointer.x;
              const ddy = ty - pointer.y;
              const dd2 = ddx * ddx + ddy * ddy;
              const RR = 220;
              if (dd2 < RR * RR) {
                const dd = Math.sqrt(dd2) || 1;
                const kk = 1 - dd / RR;
                lit = kk * kk;
                const push = kk * kk * (30 + pointer.pulse * 60) * gk;
                tx += (ddx / dd) * push;
                ty += (ddy / dd) * push;
              }
            }
            if (ripple.on) {
              const rp = ripplePush(tx, ty);
              if (rp > 0.01) {
                const ang = Math.atan2(ty - ripple.y, tx - ripple.x);
                const push2 = rp * 30 * gk;
                tx += Math.cos(ang) * push2;
                ty += Math.sin(ang) * push2;
                if (rp > lit) lit = rp;
              }
            }
          }

          const arc = Math.sin(gk * Math.PI);
          let x = rx + (tx - rx) * gk;
          // motion smear: fast scrubbing stretches the flight vertically
          const smear = Math.min(1, velSmooth * 0.05);
          let y = ry + (ty - ry) * gk - arc * (18 + P.h2 * 46);
          y += (P.h2 - 0.5) * smear * 22 * (1 - gk);
          x += Math.sin(gk * Math.PI * 2) * (P.h1 - 0.5) * 14;

          // alpha: dim lattice → bright portrait dot (+ pointer light)
          let a =
            (0.24 + 0.16 * P.h1) * appear * (1 - gk) +
            (0.12 + 0.76 * P.pw) * gk +
            near * (0.38 + 0.2 * Math.sin(t * 5 + P.h1 * 20)) * (1 - gk) * appear +
            lit * 0.42 * gk;
          if (gk > 0.4) {
            if (settle > 0) {
              // scan band sweeping down the assembled portrait
              const dScan = Math.abs(y - scanY);
              if (dScan < 92) a += (1 - dScan / 92) * 0.5 * settle * (0.3 + P.pw);
              a *= 1 + breathe * Math.sin(P.nx * 16 + P.ny * 7);
            }
            // sparse twinkles once everything has settled
            if (Math.sin(t * 2.7 + P.h1 * 44) > 0.996) a += 0.45;
          }
          if (a <= 0.012) continue;
          if (a > 1) a = 1;

          // hot portrait pixels get a soft additive halo
          if (gk > 0.6 && P.pw > 0.72 && P.h1 < 0.32 && glow) {
            const gs = 12 + P.pw * 12;
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = a * 0.2;
            ctx.drawImage(glow, x - gs / 2, y - gs / 2, gs, gs);
            ctx.globalCompositeOperation = "source-over";
          }

          const size =
            (1.9 + P.h1 * 1.1 + near * 1.6) * (1 - gk) + (1.1 + P.pw * 2.5) * gk;
          ctx.globalAlpha = a > 1 ? 1 : a;
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
      }

      /* ---- DOM layers ---------------------------------------------------- */

      // 3 — notes: rise in with a 3D tilt, leave as the portrait takes over
      for (let i = 0; i < fragRefs.current.length; i++) {
        const el = fragRefs.current[i];
        if (!el) continue;
        const inn = ease(seg(p, 0.29 + i * 0.03, 0.29 + i * 0.03 + 0.11));
        const out = ease(seg(p, 0.52 + i * 0.012, 0.52 + i * 0.012 + 0.1));
        const a = inn * (1 - out);
        el.style.opacity = a.toFixed(3);
        el.style.visibility = a <= 0.002 ? "hidden" : "visible";
        const rise = (1 - inn) * 24 - out * 8;
        const tilt = (1 - inn) * 18 - out * 8;
        el.style.transform = `translate3d(0, ${rise.toFixed(1)}px, 0) rotateX(${tilt.toFixed(1)}deg)`;
        el.style.setProperty("--line", inn.toFixed(3));
      }

      // 4 — CTA: present for the sentence, returns with the finished portrait
      if (ctaRef.current) {
        const startA = 1 - ease(seg(p, 0.28, 0.4));
        const endIn = ease(seg(p, 0.87, 0.95));
        const a = Math.max(startA, endIn);
        ctaRef.current.style.opacity = a.toFixed(3);
        ctaRef.current.style.visibility = a <= 0.002 ? "hidden" : "visible";
        ctaRef.current.style.transform = `translate3d(0, ${((1 - endIn) * 16).toFixed(1)}px, 0)`;
      }

      // 5 — the scroll hint: appears once the scene is engaged, gone before
      //     the portrait starts to assemble
      if (hintRef.current) {
        const a = ease(seg(p, 0.02, 0.1)) * (1 - ease(seg(p, 0.42, 0.52)));
        hintRef.current.style.opacity = a.toFixed(3);
      }

      // 6 — HUD: progress hairline, chapter label, percentage
      if (progressRef.current) progressRef.current.style.setProperty("--p", p.toFixed(4));
      const chapter = p < 0.26 ? 0 : p < 0.68 ? 1 : 2;
      if (chapter !== chapterShown && chapterRef.current) {
        chapterShown = chapter;
        chapterRef.current.textContent = CHAPTERS[chapter];
      }
      const pct = Math.round(p * 100);
      if (pct !== pctShown && pctRef.current) {
        pctShown = pct;
        pctRef.current.textContent = `${pct}%`;
      }
    };

    /* ---- loop -------------------------------------------------------------- */

    const tick = (now: number) => {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000));
      last = now;

      if (dt > 0.028) slow++;
      else slow = Math.max(0, slow - 1);
      if (slow > 45 && quality === 1) {
        // Sustained slowness (low-power laptop): rebuild once, lighter.
        quality = 0;
        slow = 0;
        dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        buildField();
      }

      t += dt;
      velSmooth += (vel - velSmooth) * Math.min(1, dt * 9);
      vel *= Math.exp(-dt * 6);
      if (ripple.on) {
        ripple.age += dt;
        if (ripple.age > ripple.dur) ripple.on = false;
      }
      render(dt);
      raf = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (running || !active) return;
      running = true;
      last = performance.now();
      raf = window.requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };

    /* ---- layout ------------------------------------------------------------ */

    const layout = () => {
      if (!active) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5, quality ? 99 : 1.25);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      const m = clamp(W * 0.044, 20, 72);
      const maxW = Math.min(W - m * 2, 1180);
      textX = (W - maxW) / 2;
      textY = Math.max(132, H * 0.19);
      fontSize = clamp(maxW * 0.045, 24, 56);
      lineH = fontSize * 1.14;

      layoutText();
      buildField();

      // Paint synchronously so the canvas is never empty for a frame.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(0.016);
    };

    /* ---- scroll ------------------------------------------------------------ */

    const read = () => {
      const r = section.getBoundingClientRect();
      const scrolled = -r.top;
      const span = r.height - window.innerHeight - pinOffset;
      p = span > 0 ? clamp((scrolled - pinOffset) / span, 0, 1) : 0;
      // scrubbing speed in viewport-heights per second, for the motion smear
      const now = performance.now();
      const dpx = Math.abs(scrolled - lastScrolled);
      lastScrolled = scrolled;
      const dts = Math.max(0.008, (now - lastReadAt) / 1000);
      lastReadAt = now;
      vel = Math.min(38, (dpx / Math.max(1, window.innerHeight)) / dts) * 6;
      if (!running && active) {
        // loop paused (offscreen) or not started yet: paint the exact frame
        render(0.016);
      }
    };

    /* ---- pointer ----------------------------------------------------------- */

    const onPointerMove = (event: PointerEvent) => {
      if (!active) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const inside = x > -80 && y > -80 && x < rect.width + 80 && y < rect.height + 80;
      if (!inside) {
        pointer.active = false;
        return;
      }
      pointer.active = true;
      pointer.tx = x;
      pointer.ty = y;
      if (!running && inView) start();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!active || event.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.tx = pointer.x;
      pointer.ty = pointer.y;
      pointer.active = true;
      pointer.pulse = 1;
      ripple.on = true;
      ripple.age = 0;
      ripple.x = pointer.x;
      ripple.y = pointer.y;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    /* ---- lifecycle ---------------------------------------------------------- */

    let observer: IntersectionObserver | null = null;

    const enable = () => {
      if (active) return;
      pinOffset = Math.max(0, section.querySelector<HTMLElement>(".about-scene-pin")?.offsetTop ?? 0);
      active = true;
      section.classList.add("is-live");
      if (!img.src) img.src = ABOUT_PORTRAIT;
      else if (img.complete) buildCandidates();
      layout();
      read();
      inView = true;
      start();
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver(
          (entries) => {
            inView = entries[entries.length - 1]?.isIntersecting ?? true;
            if (inView) start();
            else stop();
          },
          { rootMargin: "80px 0px 80px 0px", threshold: 0.01 },
        );
        observer.observe(section);
      }
      document.fonts?.ready.then(() => {
        if (active) layout();
      });
    };

    const disable = () => {
      active = false;
      stop();
      observer?.disconnect();
      observer = null;
      inView = true;
      section.classList.remove("is-live");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      fragRefs.current.forEach((el) => {
        if (!el) return;
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        el.style.removeProperty("visibility");
        el.style.removeProperty("--line");
      });
      if (ctaRef.current) {
        ctaRef.current.style.removeProperty("opacity");
        ctaRef.current.style.removeProperty("visibility");
        ctaRef.current.style.removeProperty("transform");
      }
      if (hintRef.current) hintRef.current.style.removeProperty("opacity");
      if (progressRef.current) progressRef.current.style.removeProperty("--p");
      chapterShown = -1;
      pctShown = -1;
    };

    const applyMode = () => {
      // The scene is scroll-driven, so a touch tablet in landscape gets it too;
      // it is the narrow layout and reduced motion that fall back to the list.
      const ok = mqWide.matches && !mqReduce.matches;
      if (ok) enable();
      else disable();
    };

    const onResize = () => layout();

    applyMode();
    mqReduce.addEventListener("change", applyMode);
    mqWide.addEventListener("change", applyMode);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("blur", onPointerLeave);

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
      img.removeEventListener("load", buildCandidates);
    };
  }, []);

  return (
    <div className="about-scene" ref={sectionRef} data-scene="about">
      <div className="about-scene-pin">
        <canvas ref={canvasRef} className="about-scene-canvas" aria-hidden="true" />

        <span className="about-scene-progress" aria-hidden="true">
          <i ref={progressRef} />
        </span>

        <p className="about-scene-sentence" id="about-sentence">
          {ABOUT_SENTENCE}
        </p>

        <div className="about-scene-frags">
          {ABOUT_NOTES.map((f, i) => (
            <article
              className="about-scene-frag"
              key={f.index}
              ref={(el) => {
                fragRefs.current[i] = el;
              }}
              style={{ left: `${f.x}%`, top: `${f.y}%` }}
            >
              <span className="n">{f.index}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>

        <div className="about-scene-cta" ref={ctaRef}>
          <a href={ABOUT_CTA.href} className="btn btn--light">
            {ABOUT_CTA.label}
            <ArrowUpRight size={15} />
          </a>
        </div>

        <span className="about-scene-hint" aria-hidden="true" ref={hintRef}>
          Scroll — the words become the portrait
        </span>


        <span className="about-scene-hud" aria-hidden="true">
          <b ref={chapterRef}>01 — The sentence</b>
          <i ref={pctRef}>0%</i>
        </span>
      </div>
    </div>
  );
}
