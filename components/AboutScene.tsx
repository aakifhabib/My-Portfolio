"use client";

import { useEffect, useRef } from "react";
import { ABOUT_CTA, ABOUT_NOTES, ABOUT_PORTRAIT, ABOUT_SENTENCE } from "@/lib/about-scene";
import { ArrowUpRight } from "@/components/icons";

/**
 * About scene — the "sentence → portrait" scroll piece, built on the same
 * architecture as the reference approach page:
 *
 *  1. The DOM is the source of truth. The sentence, the four notes and the
 *     CTA are real HTML, so the page reads and works with JS off, with reduced
 *     motion and on phones.
 *  2. On a desktop-width screen with motion allowed the section becomes one
 *     pinned viewport (`position: sticky`): the sentence is drawn on a canvas
 *     in the site's own faces. As the section scrolls the words dive, the four
 *     notes fade through, and the same words reassemble as a halftone portrait
 *     of the person behind the pixels.
 *  3. When the canvas takes over the visible DOM copy is folded into a
 *     screen-reader-only node — never removed — so the text stays in the
 *     document and assistive tech still reads the About in full.
 *
 * Everything on screen comes from the site's own About copy — no new facts.
 */

type Pt = { x: number; y: number; w: number };
type Line = { text: string; x: number; y: number; w: number };

const SANS_STACK = '"Instrument Sans Variable", "Instrument Sans", system-ui, sans-serif';

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function layoutWords(
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxW: number,
  lineH: number,
  hang: number,
): Line[] {
  const out: Line[] = [];
  let x = hang; // the opening line hangs in from the left edge
  let y = 0;
  for (const w of words) {
    const ww = ctx.measureText(w + " ").width;
    if (x > 0 && x + ww > maxW) {
      x = 0;
      y += lineH;
    }
    out.push({ text: w, x, y, w: ww });
    x += ww;
  }
  return out;
}

export default function AboutScene() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fragRefs = useRef<(HTMLElement | null)[]>([]);
  const ctaRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqWide = window.matchMedia("(min-width: 901px)");

    let active = false;
    let raf = 0;
    let dpr = 1;
    let W = 0;
    let H = 0;
    let p = 0; // scene progress, 0..1 (0 = pin reaches the top, 1 = runway end)
    let pinOffset = 0;

    let lines: Line[] = [];
    let textX = 0;
    let textY = 0;
    let fontSize = 48;
    let lineH = 54;

    let dots: Pt[] | null = null;

    /* ---- drawing ---------------------------------------------------------- */

    const portraitBox = () => {
      const h = Math.min(H * 0.7, W * 0.62);
      return { x: (W - h) / 2, y: (H - h) / 2 + 4, h };
    };

    const draw = () => {
      raf = 0;
      if (!active) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // phase windows along the scroll: hold → dive → scatter → notes → portrait
      const dive = ease(clamp((p - 0.14) / 0.2, 0, 1));
      const scatter = ease(clamp((p - 0.24) / 0.3, 0, 1));
      const gather = ease(clamp((p - 0.46) / 0.24, 0, 1));

      // 1. the sentence: dim at rest, each word warms to silver as the scene
      //    leaves the top of its runway, then the whole block dives away and
      //    is gone before the notes and the portrait arrive
      const textAlpha = 1 - dive;
      const warm = ease(clamp(p / 0.16, 0, 1));
      if (textAlpha > 0.01) {
        ctx.font = `500 ${fontSize}px ${SANS_STACK}`;
        ctx.textBaseline = "top";
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          const k = clamp(warm * 1.35 - (i / lines.length) * 0.35, 0, 1);
          const a = 0.42 + 0.58 * k;
          ctx.fillStyle = `rgba(216, 217, 222, ${a})`;
          ctx.globalAlpha = textAlpha;
          ctx.fillText(ln.text, textX + ln.x, textY + ln.y - dive * 20);
        }
        ctx.globalAlpha = 1;
      }

      // 2. words scatter into the first dots of the portrait
      if (dots && scatter > 0) {
        const box = portraitBox();
        const n = Math.min(lines.length, dots.length);
        for (let i = 0; i < n; i++) {
          const ln = lines[i];
          const d = dots[i];
          const sx = textX + ln.x + ln.w / 2;
          const sy = textY + ln.y + lineH / 2;
          const tx = box.x + d.x * box.h;
          const ty = box.y + d.y * box.h;
          const k = ease(clamp(scatter * 1.7 - (i / n) * 0.7, 0, 1));
          const x = sx + (tx - sx) * k;
          const y = sy + (ty - sy) * k;
          const s = 1 + d.w * 2.1;
          ctx.fillStyle = `rgba(243, 243, 245, ${(0.1 + 0.72 * d.w) * (0.25 + 0.75 * k)})`;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }

      // 3. the rest of the dots rain into the shape
      if (dots && gather > 0) {
        const box = portraitBox();
        const n = Math.min(lines.length, dots.length);
        for (let i = n; i < dots.length; i++) {
          const d = dots[i];
          const delay = (i / dots.length) * 0.6;
          const k = ease(clamp((gather - delay) / 0.4, 0, 1));
          if (k <= 0) continue;
          const x = box.x + d.x * box.h;
          const y = box.y + d.y * box.h + (1 - k) * 40;
          const s = 1 + d.w * 2;
          ctx.fillStyle = `rgba(243, 243, 245, ${(0.1 + 0.68 * d.w) * k})`;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }

      // 4. HTML notes: rise in as the words scatter, leave as the portrait forms
      fragRefs.current.forEach((el, i) => {
        if (!el) return;
        const inn = ease(clamp((p - 0.3 - i * 0.035) / 0.13, 0, 1));
        const out = ease(clamp((p - 0.5 - i * 0.015) / 0.12, 0, 1));
        const a = inn * (1 - out);
        el.style.opacity = String(a);
        el.style.transform = `translate3d(0, ${(1 - inn) * 18}px, 0)`;
        el.style.visibility = a <= 0.001 ? "hidden" : "visible";
      });

      // the hint stays while there is still a transition ahead of you, then
      // fades once the portrait is complete
      if (hintRef.current) {
        const a = ease(clamp((p - 0.06) / 0.1, 0, 1)) * (1 - ease(clamp((p - 0.86) / 0.1, 0, 1)));
        hintRef.current.style.opacity = String(a);
      }

      // 5. the CTA is there from the first frame (it is the call to action of
      //    the sentence) and leaves as the words dive
      if (ctaRef.current) {
        const a = 1 - ease(clamp((p - 0.3) / 0.12, 0, 1));
        ctaRef.current.style.opacity = String(a);
        ctaRef.current.style.visibility = a <= 0.001 ? "hidden" : "visible";
      }
    };

    const kick = () => {
      if (!raf && active) raf = window.requestAnimationFrame(draw);
    };

    /* ---- portrait → dot cloud -------------------------------------------- */

    const img = new Image();
    img.decoding = "async";

    const buildDots = () => {
      if (!img.complete || !img.naturalWidth) return;
      const MAX = 96;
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
      const corner2 = [
        data[(ow - 1) * 4],
        data[(ow - 1) * 4 + 1],
        data[(ow - 1) * 4 + 2],
      ];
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
        // Keep anything that is neither the backdrop nor the white shirt —
        // that leaves the suit, the hair and the face; dark ink reads at full
        // weight, the warm mid-tones of the face a little lighter.
        if (dist > 0.16 && lum < 0.74) {
          const ink = clamp((0.74 - lum) / 0.62, 0.22, 1);
          pts.push({
            x: (i % ow) / ow,
            y: Math.floor(i / ow) / oh,
            w: ink,
          });
        }
      }
      // top-down order so the shape fills from the head down
      pts.sort((a, b) => a.y - b.y);
      dots = pts;
      kick();
    };
    img.addEventListener("load", buildDots);

    /* ---- layout ----------------------------------------------------------- */

    const resize = () => {
      if (!active) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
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

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `500 ${fontSize}px ${SANS_STACK}`;
      lines = layoutWords(ctx, ABOUT_SENTENCE.split(/\s+/), maxW, lineH, Math.round(fontSize * 2.6));
      // Paint synchronously so the canvas is never empty while the first frame
      // is queued (the section is already on screen when it mounts).
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      draw();
    };

    /* ---- scroll ----------------------------------------------------------- */

    const read = () => {
      // The scene sits under the section head, so the pin only starts moving
      // once its top reaches the viewport top: progress runs from there to the
      // end of the runway, never before.
      const r = section.getBoundingClientRect();
      const scrolled = -r.top;
      const span = r.height - window.innerHeight - pinOffset;
      p = span > 0 ? clamp((scrolled - pinOffset) / span, 0, 1) : 0;
      kick();
    };

    /* ---- lifecycle -------------------------------------------------------- */

    const enable = () => {
      if (active) return;
      // Measure where the pin sits inside the runway before it goes sticky, so
      // the scroll progress starts exactly when the pin reaches the viewport top.
      pinOffset = Math.max(0, section.querySelector<HTMLElement>(".about-scene-pin")?.offsetTop ?? 0);
      active = true;
      // `.is-live` hides the DOM sentence in CSS and shows the canvas instead.
      section.classList.add("is-live");
      img.src = ABOUT_PORTRAIT;
      resize();
      read();
      document.fonts?.ready.then(() => {
        if (active) resize();
      });
    };

    const disable = () => {
      active = false;
      section.classList.remove("is-live");
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      fragRefs.current.forEach((el) => {
        if (!el) return;
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        el.style.removeProperty("visibility");
      });
      if (ctaRef.current) {
        ctaRef.current.style.removeProperty("opacity");
        ctaRef.current.style.removeProperty("visibility");
      }
      if (hintRef.current) hintRef.current.style.removeProperty("opacity");
    };

    const applyMode = () => {
      // The scene is scroll-driven, so a touch tablet in landscape gets it too;
      // it is the narrow layout and reduced motion that fall back to the list.
      const ok = mqWide.matches && !mqReduce.matches;
      if (ok) enable();
      else disable();
    };

    applyMode();
    mqReduce.addEventListener("change", applyMode);
    mqWide.addEventListener("change", applyMode);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", read, { passive: true });

    return () => {
      disable();
      mqReduce.removeEventListener("change", applyMode);
      mqWide.removeEventListener("change", applyMode);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", read);
      img.removeEventListener("load", buildDots);
    };
  }, []);

  return (
    <div className="about-scene" ref={sectionRef} data-scene="about">
      <div className="about-scene-pin">
        <canvas ref={canvasRef} className="about-scene-canvas" aria-hidden="true" />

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
      </div>
    </div>
  );
}
