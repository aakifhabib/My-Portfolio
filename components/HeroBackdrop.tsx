"use client";

import { useEffect, useRef } from "react";
import { FRAGMENT_SHADER, QUAD_POSITIONS, VERTEX_SHADER } from "@/lib/hero-shader/shaders";

/**
 * Animated WebGL backdrop for the hero.
 *
 * Adapted from the supplied three.js class-based snippet (Stage / Mesh with a
 * RawShaderMaterial drawing a full-screen quad). The original used a global
 * `THREE`, `document.getElementById`, a dat.GUI panel and GSAP; here it is a
 * self-contained React client component with no globals, no debug UI, and
 * proper resize / visibility / cleanup handling.
 *
 * The fragment shader draws three sine waves (red, green, blue) that are
 * slightly offset from each other via `distortion`, producing chromatic
 * ribbons of light over a near-black field. `xScale`, `yScale` and
 * `distortion` keep their original meaning.
 *
 * Motion stops for `prefers-reduced-motion` (a single still frame is drawn)
 * and pauses when the hero scrolls out of view.
 */

export default function HeroBackdrop() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // three.js is the heaviest dependency on the site. Load it only once the
    // browser is idle so it never competes with the hero's text and portrait
    // for bandwidth or main-thread time; the CSS fallback washes underneath
    // until the module resolves. If the visitor has already scrolled past the
    // hero by then, skip the download altogether; they can still get it on
    // the next visit (or when scrolling back up) from the browser cache.
    const heroBottom = () => window.scrollY + window.innerHeight > 96;
    const whenIdle: (fn: () => void) => () => void =
      typeof window.requestIdleCallback === "function"
        ? (fn) => {
            const id = window.requestIdleCallback(fn, { timeout: 1800 });
            return () => window.cancelIdleCallback(id);
          }
        : (fn) => {
            const id = window.setTimeout(fn, 260);
            return () => window.clearTimeout(id);
          };

    let disposed = false;
    let cancelIdle: (() => void) | null = null;
    let teardown: (() => void) | null = null;
    let loading = false;

    const mount = async () => {
      const mod = await import("three");
      if (disposed) return;
      teardown = setup(mod, host, canvas, reduceMotion);
    };

    const schedule = () => {
      if (disposed || teardown || loading) return;
      cancelIdle = whenIdle(() => {
        cancelIdle = null;
        if (disposed || teardown || loading || !heroBottom()) return;
        loading = true;
        void mount().catch(() => {
          loading = false;
          /* chunk failed to load — the CSS fallback stays visible */
        });
      });
    };

    schedule();

    // If the visitor scrolls back to the top after the first idle pass was
    // skipped, try again then.
    const onScroll = () => {
      if (!teardown && !loading && !cancelIdle && heroBottom()) schedule();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      disposed = true;
      window.removeEventListener("scroll", onScroll);
      cancelIdle?.();
      teardown?.();
    };
  }, []);

  return (
    <div className="hero-backdrop" ref={hostRef} aria-hidden="true">
      <canvas id="webgl-canvas" ref={canvasRef} />
      <span className="hero-backdrop-fade" />
    </div>
  );
}

function setup(
  mod: typeof import("three"),
  host: HTMLDivElement,
  canvas: HTMLCanvasElement,
  reduceMotion: boolean,
): () => void {
  const {
    BufferAttribute,
    BufferGeometry,
    DoubleSide,
    Mesh,
    OrthographicCamera,
    RawShaderMaterial,
    Scene,
    Vector2,
    WebGLRenderer,
  } = mod;

  {
    let renderer: InstanceType<typeof WebGLRenderer>;
    try {
      renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });
    } catch {
      // No WebGL (old browser, blocked GPU): the CSS fallback behind the
      // canvas stays visible, so simply bail out.
      return () => {};
    }

    const scene = new Scene();
    // The vertex shader ignores camera matrices, but three still needs a
    // sane frustum for culling — so a normal orthographic camera it is.
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);

    const uniforms = {
      resolution: { value: new Vector2(1, 1) },
      time: { value: 0 },
      xScale: { value: 1.0 },
      yScale: { value: 0.5 },
      distortion: { value: 0.1 },
    };

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(QUAD_POSITIONS), 3));

    const material = new RawShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      side: DoubleSide,
    });

    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    // Cap the pixel ratio so 3x phones don't pay for a 3x fragment shader.
    // The shader only draws soft ribbons, so a lower cap costs nothing visually.
    const setPixelRatio = () => {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    };
    setPixelRatio();

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      const buffer = renderer.getDrawingBufferSize(new Vector2());
      uniforms.resolution.value.set(buffer.x, buffer.y);
    };

    resize();

    const render = () => {
      renderer.render(scene, camera);
    };

    // Draw the first frame immediately so there is no flash of emptiness.
    render();

    // While the visitor is scrolling the waves are the least important thing
    // on screen: drop the buffer to a lower resolution so the frame budget goes
    // to the scroll itself, then restore it once the scrolling stops.
    const highRatio = () => Math.min(window.devicePixelRatio || 1, 1.5);
    const lowRatio = () => Math.min(highRatio(), 0.75);
    let qualityTimer = 0;
    const busy = () => {
      if (reduceMotion) return;
      if (renderer.getPixelRatio() !== lowRatio()) {
        renderer.setPixelRatio(lowRatio());
        resize();
      }
      window.clearTimeout(qualityTimer);
      qualityTimer = window.setTimeout(() => {
        if (renderer.getPixelRatio() !== highRatio()) {
          renderer.setPixelRatio(highRatio());
          resize();
        }
      }, 160);
    };
    window.addEventListener("scroll", busy, { passive: true });
    window.addEventListener("touchmove", busy, { passive: true });

    // ResizeObserver tracks the hero box (font load, orientation, mobile
    // toolbar); the window listener is a cheap belt-and-braces fallback.
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(host);
    const listenForResize = () => resize();
    window.addEventListener("resize", listenForResize);

    let rafId = 0;
    let running = true;
    let inView = true;
    let last = performance.now();

    // Matches the snippet's original pace (0.01 per frame at ~60fps), but
    // expressed per second so high-refresh displays don't speed it up.
    const SPEED = 0.6;

    const tick = (now: number) => {
      rafId = 0;
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      uniforms.time.value += dt * SPEED;
      render();
      if (inView && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const start = () => {
      if (!running || rafId || reduceMotion || !inView || document.hidden) return;
      last = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    let intersection: IntersectionObserver | null = null;
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    if (reduceMotion) {
      // A still, pleasant frame — no motion, no loop.
      uniforms.time.value = 2.4;
      render();
    } else {
      if ("IntersectionObserver" in window) {
        intersection = new IntersectionObserver(
          (entries) => {
            inView = entries.some((entry) => entry.isIntersecting);
            if (inView) start();
            else stop();
          },
          { threshold: 0 },
        );
        intersection.observe(host);
      }
      document.addEventListener("visibilitychange", onVisibility);
      start();
    }

    return () => {
      running = false;
      stop();
      window.clearTimeout(qualityTimer);
      window.removeEventListener("scroll", busy);
      window.removeEventListener("touchmove", busy);
      document.removeEventListener("visibilitychange", onVisibility);
      intersection?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", listenForResize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }
}
