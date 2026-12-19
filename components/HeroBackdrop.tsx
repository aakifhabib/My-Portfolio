"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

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

const VERTEX_SHADER = /* glsl */ `
attribute vec3 position;

void main() {
  gl_Position = vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform vec2 resolution;
uniform float time;
uniform float xScale;
uniform float yScale;
uniform float distortion;

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - resolution) / min(resolution.x, resolution.y);
  float d = length(p) * distortion;
  float rx = p.x * (1.0 + d);
  float gx = p.x;
  float bx = p.x * (1.0 - d);
  float r = 0.05 / abs(p.y + sin((rx + time) * xScale) * yScale);
  float g = 0.05 / abs(p.y + sin((gx + time) * xScale) * yScale);
  float b = 0.05 / abs(p.y + sin((bx + time) * xScale) * yScale);
  gl_FragColor = vec4(r, g, b, 1.0);
}
`;

/** Full-screen quad: two triangles covering clip space. */
const QUAD_POSITIONS = [
  -1.0, -1.0, 0.0,
  1.0, -1.0, 0.0,
  -1.0, 1.0, 0.0,
  1.0, -1.0, 0.0,
  -1.0, 1.0, 0.0,
  1.0, 1.0, 0.0,
];

export default function HeroBackdrop() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });
    } catch {
      // No WebGL (old browser, blocked GPU): the CSS fallback behind the
      // canvas stays visible, so simply bail out.
      return;
    }

    const scene = new THREE.Scene();
    // The vertex shader ignores camera matrices, but three still needs a
    // sane frustum for culling — so a normal orthographic camera it is.
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);

    const uniforms = {
      resolution: { value: new THREE.Vector2(1, 1) },
      time: { value: 0 },
      xScale: { value: 1.0 },
      yScale: { value: 0.5 },
      distortion: { value: 0.1 },
    };

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(QUAD_POSITIONS), 3));

    const material = new THREE.RawShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      // Cap the pixel ratio so 3x phones don't pay for a 3x fragment shader.
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      uniforms.resolution.value.set(buffer.x, buffer.y);
    };

    resize();

    const render = () => {
      renderer.render(scene, camera);
    };

    // Draw the first frame immediately so there is no flash of emptiness.
    render();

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
      document.removeEventListener("visibilitychange", onVisibility);
      intersection?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", listenForResize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="hero-backdrop" ref={hostRef} aria-hidden="true">
      <canvas id="webgl-canvas" ref={canvasRef} />
      <span className="hero-backdrop-fade" />
    </div>
  );
}
