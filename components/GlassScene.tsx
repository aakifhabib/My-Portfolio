"use client";

import { useEffect, useRef } from "react";
import type { BufferGeometry as ThreeBufferGeometry } from "three";

/**
 * The "Design World" glass cuboid — now a travelling layer that follows the
 * reader down the whole page.
 *
 * One site-level, `position: fixed` WebGL canvas (see `.glass-layer` in
 * globals.css) is mounted once in `app/page.tsx`. It draws a rotatable glass
 * block that refracts a rasterised replica of the heading of whichever section
 * the block is currently visiting (measured straight off the DOM, so the cube
 * reads as a lens over the page's own type). The replica is drawn onto an
 * offscreen 2D canvas and blitted as a fullscreen quad, then bent by the cube's
 * fragment shader with chromatic dispersion (two passes: back faces, then
 * front faces; screen-space refraction; 16 slide iterations; 6 spectral bands).
 *
 * Travel: a small set of per-section "stations" is measured from the live DOM
 * (the pocket between a heading and its lead paragraph, the left gutter beside
 * the project / service / toolkit cards, the gap between the journey intro and
 * timeline, the column between the contact copy and form, the space below the
 * form…). The cube glides between them along the scroll timeline with an eased
 * blend plus a critically-damped follow, shrinking in flight and shrinking to
 * fit whatever free space it currently has. Every station anchor is refined
 * against a live obstacle map (text runs, media, controls, cards) and the
 * target point is pushed out of anything it gets too close to, so the block
 * rests in free space and never sits on copy or controls.
 *
 * Additive to the page: the DOM, copy, buttons and nav are untouched. The
 * canvas is `pointer-events: none`, screen-blended, sits below the header and
 * flow rail, and only the cube itself is composited to the screen.
 *
 *  - drag the cube (mouse / pen) to spin it; it keeps spinning with inertia
 *    and drifts when idle. Hovering it shows a grab cursor.
 *  - `prefers-reduced-motion`: still frames only — no spin loop, no smoothing
 *  - no WebGL / model fetch failure: falls back to a rounded box; ≤900px the
 *    layer is hidden entirely by CSS
 */

const MODEL_URL =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260929_212926_92423081-b0e4-4f5a-b650-14af6c05c058.glb";

const HERO_TEX = ".hero h1";

/** Regions / elements the obstacle map ignores (decorative, clipped or fixed). */
const SKIP_SEL =
  ".glass-layer, .sr-only, .skip-link, .mobile-panel, .about-scene, .work-scene, .journey-scene, .marquee, .project-ghost, .footer-ghost, .orbit-badge";
const HARD_SEL =
  "img, svg, canvas, video, input, textarea, select, button, a, summary, details, .preview, .holo, .copy-btn, .tag-pill, .badge, .faq-ic, .service-arrow, .service-spore, .timeline-item .n, .stat b, .orbit-badge, .flow-rail";

/** Half-width of the rotated cube as a fraction of its nominal CSS size. */
const R = 0.6;
const REGION_SEL = ".hero, .marquee, .section, .site-footer";

type Rect4 = [number, number, number, number]; // l, t, r, b (document coords)
type Station = {
  id: string;
  from: number;
  to: number;
  x: number;
  y: number; // doc y when `doc`, viewport y otherwise
  doc: boolean;
  pref: number; // fitted cube size, CSS px
  o: number; // opacity
  tex: string; // selector of the heading the cube refracts
  free: boolean; // false = may overlap content (the hero lens)
};

export default function GlassScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    // The layer is display:none ≤900px (globals.css); skip WebGL entirely there.
    if (window.matchMedia("(max-width: 900px)").matches) return;

    let disposed = false;
    let teardown: (() => void) | null = null;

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

    const cancel = { fn: null as (() => void) | null };

    const boot = async () => {
      if (disposed) return;
      try {
        const mod = await import("three");
        if (disposed) return;
        teardown = await setup(mod, host, canvas);
      } catch {
        /* no WebGL or the chunk failed — the page stays as fallback */
      }
    };

    cancel.fn = whenIdle(() => {
      void boot();
    });

    return () => {
      disposed = true;
      cancel.fn?.();
      teardown?.();
    };
  }, []);

  return (
    <div className="glass-layer" ref={hostRef} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  helpers                                                             */
/* ------------------------------------------------------------------ */

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth01 = (t: number) => {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
};

/* ------------------------------------------------------------------ */
/*  WebGL setup                                                        */
/* ------------------------------------------------------------------ */

type Three = typeof import("three");

async function setup(mod: Three, host: HTMLDivElement, canvas: HTMLCanvasElement): Promise<() => void> {
  const [{ GLTFLoader }, { mergeVertices, mergeGeometries }, { RoundedBoxGeometry }] = await Promise.all([
    import("three/addons/loaders/GLTFLoader.js"),
    import("three/addons/utils/BufferGeometryUtils.js"),
    import("three/addons/geometries/RoundedBoxGeometry.js"),
  ]);

  const {
    BackSide,
    BufferGeometry,
    CanvasTexture,
    ClampToEdgeWrapping,
    FrontSide,
    Group,
    HalfFloatType,
    LinearFilter,
    LinearSRGBColorSpace,
    Mesh,
    OrthographicCamera,
    PerspectiveCamera,
    PlaneGeometry,
    Quaternion,
    Scene,
    ShaderMaterial,
    SRGBColorSpace,
    Vector2,
    Vector3,
    WebGLRenderTarget,
    WebGLRenderer,
  } = mod;

  let renderer: InstanceType<typeof WebGLRenderer>;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return () => {};
  }

  // Transparent outside the cube: the layer composites over the page with
  // `mix-blend-mode: screen`, so only the glass itself adds light.
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  const scene = new Scene();
  const pivot = new Group();
  const spinner = new Group();
  scene.add(pivot);
  pivot.add(spinner);

  /* ---- background heading replica: 2D canvas → CanvasTexture -------- */

  const bgCanvas = document.createElement("canvas");
  const bgCtx = bgCanvas.getContext("2d");
  const bgTex = new CanvasTexture(bgCanvas);
  bgTex.colorSpace = SRGBColorSpace;
  bgTex.minFilter = LinearFilter;
  bgTex.magFilter = LinearFilter;
  bgTex.generateMipmaps = false;
  bgTex.wrapS = ClampToEdgeWrapping;
  bgTex.wrapT = ClampToEdgeWrapping;

  const bgScene = new Scene();
  const bgCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgMat = new ShaderMaterial({
    uniforms: { uTex: { value: bgTex } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying vec2 vUv;
      void main() {
        gl_FragColor = texture2D(uTex, vUv);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
  const bgQuad = new Mesh(new PlaneGeometry(2, 2), bgMat);
  bgQuad.frustumCulled = false;
  bgScene.add(bgQuad);

  /* ---- glass material (two passes: back faces, then front) -------- */

  const glassVertex = /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vEye;
    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec4 mvPos = viewMatrix * worldPos;
      gl_Position = projectionMatrix * mvPos;
      vNormal = normalize(normalMatrix * normal);
      vEye = normalize(mvPos.xyz);
    }
  `;

  const glassFragment = /* glsl */ `
    uniform sampler2D uTexture;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uBackside;
    uniform float uIorR;
    uniform float uIorY;
    uniform float uIorG;
    uniform float uIorC;
    uniform float uIorB;
    uniform float uIorP;
    uniform float uRefractPower;
    uniform float uChromatic;
    uniform float uSaturation;
    uniform float uShininess;
    uniform float uDiffuseness;
    uniform float uFresnelPower;
    uniform vec3 uLight;

    varying vec3 vNormal;
    varying vec3 vEye;

    const int LOOP = 16;

    vec3 sat(vec3 rgb, float adjustment) {
      const vec3 W = vec3(0.2125, 0.7154, 0.0721);
      vec3 intensity = vec3(dot(rgb, W));
      return mix(intensity, rgb, adjustment);
    }

    float specular(vec3 light, float shininess, float diffuseness) {
      vec3 n = normalize(vNormal);
      vec3 l = normalize(-light);
      vec3 h = normalize(vEye + l);
      return pow(max(dot(n, h), 0.0), shininess) + max(0.0, dot(n, l)) * diffuseness;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uResolution;
      vec3 n = normalize(vNormal);
      if (uBackside > 0.5) n = -n;
      vec3 eye = normalize(vEye);

      vec3 refracted = vec3(0.0);

      for (int i = 0; i < LOOP; i++) {
        float slide = float(i) / float(LOOP) * 0.045;

        vec3 r = refract(eye, n, 1.0 / uIorR);
        vec3 y = refract(eye, n, 1.0 / uIorY);
        vec3 g = refract(eye, n, 1.0 / uIorG);
        vec3 c = refract(eye, n, 1.0 / uIorC);
        vec3 b = refract(eye, n, 1.0 / uIorB);
        vec3 p = refract(eye, n, 1.0 / uIorP);

        vec3 texR = texture2D(uTexture, uv + r.xy * (uRefractPower + slide * 1.0) * uChromatic).rgb;
        vec3 texY = texture2D(uTexture, uv + y.xy * (uRefractPower + slide * 1.0) * uChromatic).rgb;
        vec3 texG = texture2D(uTexture, uv + g.xy * (uRefractPower + slide * 2.0) * uChromatic).rgb;
        vec3 texC = texture2D(uTexture, uv + c.xy * (uRefractPower + slide * 2.5) * uChromatic).rgb;
        vec3 texB = texture2D(uTexture, uv + b.xy * (uRefractPower + slide * 3.0) * uChromatic).rgb;
        vec3 texP = texture2D(uTexture, uv + p.xy * (uRefractPower + slide * 1.0) * uChromatic).rgb;

        float R = texR.x * 0.5;
        float Y = (texY.x * 2.0 + texY.y * 2.0 - texY.z) / 6.0;
        float G = texG.y * 0.5;
        float C = (texC.y * 2.0 + texC.z * 2.0 - texC.x) / 6.0;
        float B = texB.z * 0.5;
        float P = (texP.z * 2.0 + texP.x * 2.0 - texP.y) / 6.0;

        float outR = R + (2.0 * P + 2.0 * Y - C) / 3.0;
        float outG = G + (2.0 * Y + 2.0 * C - P) / 3.0;
        float outB = B + (2.0 * C + 2.0 * P - Y) / 3.0;

        refracted += vec3(outR, outG, outB);
      }

      refracted /= float(LOOP);
      refracted = sat(refracted, uSaturation);

      vec3 color = refracted;

      float spec = specular(uLight, uShininess, uDiffuseness) +
                   specular(vec3(1.0, 1.0, -1.0), uShininess * 0.6, uDiffuseness * 0.5);
      color += spec * (uBackside > 0.5 ? 0.35 : 1.0);

      float fresnel = pow(1.0 + dot(eye, n), uFresnelPower);
      color = mix(color, vec3(1.0), fresnel * (uBackside > 0.5 ? 0.25 : 0.55));

      color += vec3(0.004, 0.005, 0.007);

      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }
  `;

  const makeGlass = (backside: boolean, refractPower: number) =>
    new ShaderMaterial({
      uniforms: {
        uTexture: { value: null },
        uResolution: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uBackside: { value: backside ? 1 : 0 },
        uIorR: { value: 1.15 },
        uIorY: { value: 1.16 },
        uIorG: { value: 1.18 },
        uIorC: { value: 1.22 },
        uIorB: { value: 1.22 },
        uIorP: { value: 1.22 },
        uRefractPower: { value: refractPower },
        uChromatic: { value: 0.5 },
        uSaturation: { value: 1.08 },
        uShininess: { value: 90 },
        uDiffuseness: { value: 0.02 },
        uFresnelPower: { value: 5.0 },
        uLight: { value: new Vector3(-1, 1, 1) },
      },
      vertexShader: glassVertex,
      fragmentShader: glassFragment,
      side: backside ? BackSide : FrontSide,
    });

  const backMat = makeGlass(true, 0.22);
  const frontMat = makeGlass(false, 0.3);

  const cube = new Mesh(new BufferGeometry(), frontMat);
  cube.visible = false;
  spinner.add(cube);

  /* ---- render targets --------------------------------------------- */

  const makeTarget = () => {
    const rt = new WebGLRenderTarget(2, 2, { type: HalfFloatType });
    rt.texture.colorSpace = LinearSRGBColorSpace;
    rt.texture.minFilter = LinearFilter;
    rt.texture.magFilter = LinearFilter;
    rt.texture.generateMipmaps = false;
    return rt;
  };
  const rtBack = makeTarget();
  const rtFront = makeTarget();
  backMat.uniforms.uTexture.value = rtBack.texture;
  frontMat.uniforms.uTexture.value = rtFront.texture;

  /* ---- viewport / travel state ------------------------------------ */

  let W = 1;
  let H = 1;
  let visH = 1;
  let visW = 1;
  let baseX = 0;
  let baseY = 0;

  // Smoothed cube in CSS px (viewport coords) + size.
  const cur = { x: 0, y: 0, size: 0, o: 0 };
  const tgt = { x: 0, y: 0, size: 0, o: 0, tex: HERO_TEX };
  let curInit = false;

  // Travel stations + the live obstacle map (document coords).
  let stations: Station[] = [];
  let hardObs: Rect4[] = [];
  let measureAt = -1e9;
  let stationsDirty = true;
  let replicaSrcBox: Rect4 | null = null;

  // Replica state.
  let replicaTex = HERO_TEX;
  let replicaKey = "";
  let replicaAt = -1e9;

  // Hover lean (world units).
  let leanX = 0;
  let leanY = 0;
  /* ---- DOM measuring ---------------------------------------------- */

  const qs = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) =>
    root.querySelector<T>(sel);
  const qsa = (sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<HTMLElement>(sel));

  const docRect = (e: Element | null): Rect4 | null => {
    if (!e) return null;
    const r = e.getBoundingClientRect();
    if (r.right - r.left < 1 || r.bottom - r.top < 1) return null;
    const sy = window.scrollY;
    return [r.left, r.top + sy, r.right, r.bottom + sy];
  };

  // Hidden = not rendered at all. Below-the-fold content sits at opacity 0
  // until its scroll reveal fires; it still occupies its space, so opacity is
  // deliberately ignored here.
  const showOf = (e: Element) => {
    const cs = getComputedStyle(e);
    return cs.display !== "none" && cs.visibility !== "hidden";
  };

  // Every `[data-reveal]` block below the fold is still parked in its
  // pre-reveal transform (translated, scaled, rotated). Geometry is always
  // measured with those neutralised (see `.is-glass-measuring` in globals.css),
  // so a station is the same whether it is measured before or after the block
  // reveals — the cube never jumps as elements animate in. The class is added
  // and removed inside one rAF callback, so the neutralised frame is never
  // painted.
  const withRestLayout = <T,>(fn: () => T): T => {
    root.classList.add("is-glass-measuring");
    void document.documentElement.offsetHeight;
    try {
      return fn();
    } finally {
      root.classList.remove("is-glass-measuring");
    }
  };

  /** Union of every text-run rect inside `root` (document coords). */
  const inkRect = (root: Element | null): Rect4 | null => {
    if (!root) return null;
    const sy = window.scrollY;
    let l = 1e9;
    let t = 1e9;
    let r = -1e9;
    let b = -1e9;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = walker.nextNode())) {
      if (!(n.textContent ?? "").trim()) continue;
      const pe = n.parentElement;
      if (!pe || pe.closest(SKIP_SEL)) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      const rects = rg.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const q = rects[i];
        if (q.width < 1 || q.height < 1) continue;
        if (q.left < l) l = q.left;
        if (q.top + sy < t) t = q.top + sy;
        if (q.right > r) r = q.right;
        if (q.bottom + sy > b) b = q.bottom + sy;
      }
    }
    return l < r ? [l, t, r, b] : null;
  };

  const union = (rs: (Rect4 | null)[]): Rect4 | null => {
    let l = 1e9;
    let t = 1e9;
    let r = -1e9;
    let b = -1e9;
    let any = false;
    for (const q of rs) {
      if (!q) continue;
      any = true;
      if (q[0] < l) l = q[0];
      if (q[1] < t) t = q[1];
      if (q[2] > r) r = q[2];
      if (q[3] > b) b = q[3];
    }
    return any ? [l, t, r, b] : null;
  };

  /** Everything the cube must not cover, across the whole page, in document
   *  coords: every text run's ink box plus media, controls and chips. */
  const measureObstacles = () => {
    const sy = window.scrollY;
    const hard: Rect4[] = [];
    for (const reg of qsa(REGION_SEL)) {
      const rr = reg.getBoundingClientRect();
      if (rr.height < 20) continue;

      const walker = document.createTreeWalker(reg, NodeFilter.SHOW_TEXT);
      let n: Node | null;
      while ((n = walker.nextNode())) {
        if (!(n.textContent ?? "").trim()) continue;
        const pe = n.parentElement;
        if (!pe) continue;
        if (pe.closest(SKIP_SEL)) continue;
        if (!showOf(pe)) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        const rects = rg.getClientRects();
        for (let i = 0; i < rects.length; i++) {
          const q = rects[i];
          if (q.width < 2 || q.height < 2) continue;
          hard.push([q.left, q.top + sy, q.right, q.bottom + sy]);
        }
      }

      for (const e of qsa(HARD_SEL, reg)) {
        if (e.closest(SKIP_SEL)) continue;
        if (!showOf(e)) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 5 || r.height < 5) continue;
        if (r.width > W * 0.94 && r.height > H * 0.94) continue;
        hard.push([r.left, r.top + sy, r.right, r.bottom + sy]);
      }
    }
    hardObs = hard;
  };
  /** Nearest distance from (x, y) to any rect in `rects`. */
  const nearest = (x: number, y: number, rects: Rect4[]) => {
    let best = 1e9;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const dx = x < r[0] ? r[0] - x : x > r[2] ? x - r[2] : 0;
      const dy = y < r[1] ? r[1] - y : y > r[3] ? y - r[3] : 0;
      const d = dx === 0 ? dy : dy === 0 ? dx : Math.sqrt(dx * dx + dy * dy);
      if (d < best) best = d;
    }
    return best;
  };

  /** Nearest obstacle, the closest point on it, and whether (x, y) is inside it. */
  const nearestInfo = (x: number, y: number, rects: Rect4[]) => {
    let best = 1e9;
    let cx = 0;
    let cy = 0;
    let idx = -1;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const px = x < r[0] ? r[0] : x > r[2] ? r[2] : x;
      const py = y < r[1] ? r[1] : y > r[3] ? r[3] : y;
      const dx = x - px;
      const dy = y - py;
      const d =
        dx === 0 && dy === 0 ? 0 : dx === 0 ? Math.abs(dy) : dy === 0 ? Math.abs(dx) : Math.sqrt(dx * dx + dy * dy);
      if (d < best) {
        best = d;
        cx = px;
        cy = py;
        idx = i;
      }
    }
    return { d: best, cx, cy, i: idx };
  };

  /** Room always reserved for the floating header and the flow rail. */
  const headerBottom = () => 82;
  const laneRight = () => (W >= 1180 ? W - 190 : W - 4);

  /** Room available around (x, y) for a cube of half-width R·size. The page
   *  edges, the header band and the flow rail count as obstacles too. */
  const fitAt = (x: number, y: number, rects: Rect4[], pref: number) => {
    const hc = nearest(x, y, rects);
    const edge = Math.min(x - 4, laneRight() - x);
    return Math.floor(Math.max(0, Math.min(pref, (Math.min(hc, edge) - 8) / R)));
  };

  /** Nudge a station anchor to the roomiest spot nearby and fit its size. */
  const refine = (ax: number, ay: number, rects: Rect4[], pref: number) => {
    let bx = ax;
    let by = ay;
    let bScore = -1e9;
    let bSize = 0;
    const evalAt = (x: number, y: number) => {
      const fit = fitAt(x, y, rects, pref);
      const score = fit - 0.42 * Math.hypot(x - ax, y - ay);
      if (score > bScore) {
        bScore = score;
        bSize = fit;
        bx = x;
        by = y;
      }
    };
    const Rg = Math.min(180, 0.22 * H);
    const coarse = Rg / 4;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) evalAt(ax + i * coarse, ay + j * coarse);
    const cx = bx;
    const cy = by;
    const fine = coarse / 4;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) evalAt(cx + i * fine, cy + j * fine);
    const x = clamp(bx, 4, laneRight());
    return { x, y: by, size: Math.max(0, Math.min(pref, bSize)) };
  };

  /** Fit a gutter dock: its position is tracked to the viewport, so it must
   *  clear obstacles at every scroll depth in its own window. */
  const refineDock = (ax: number, ay: number, from: number, to: number, pref: number) => {
    const s0 = clamp(from, 0, Math.max(0, document.documentElement.scrollHeight - H));
    const s1 = clamp(to, s0, Math.max(0, document.documentElement.scrollHeight - H));
    const steps: number[] = [];
    const n = 5;
    for (let i = 0; i < n; i++) steps.push(s0 + ((s1 - s0) * i) / (n - 1 || 1));
    let bx = ax;
    let by = ay;
    let bScore = -1e9;
    let bSize = 0;
    const evalAt = (x: number, y: number) => {
      let m = pref;
      for (const s of steps) m = Math.min(m, fitAt(x, s + y, hardObs, pref));
      const score = m - 0.4 * Math.hypot(x - ax, y - ay);
      if (score > bScore) {
        bScore = score;
        bSize = m;
        bx = x;
        by = y;
      }
    };
    for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) evalAt(ax + i * 18, ay + j * 22);
    const cx = bx;
    const cy = by;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) evalAt(cx + i * 6, cy + j * 8);
    return { x: clamp(bx, 4, laneRight()), y: by, size: Math.max(0, Math.min(pref, bSize)) };
  };

  /** Per-section resting spots, measured off the live DOM. */
  const measureStations = () => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - H);
    const leadPref = Math.round(Math.min(0.3 * H, 0.2 * W));
    const out: Station[] = [];
    const rectOf = (sel: string) => docRect(qs(sel));
    const span = (rs: Rect4[]) => ({ top: Math.min(...rs.map((r) => r[1])), bot: Math.max(...rs.map((r) => r[3])) });

    // ---- hero: the v11 lens over its own headline ----------------------
    const hero = rectOf(".hero");
    const narrow = W < 768 || W / H < 1;
    out.push({
      id: "hero",
      from: 0,
      to: clamp(hero ? hero[3] - 0.85 * H : 0, 0, maxScroll),
      x: W * (narrow ? 0.5 : 0.565),
      y: H * (narrow ? 0.45 : 0.47),
      doc: false,
      pref: Math.min(H * 0.385, W * 0.235),
      o: 1,
      tex: HERO_TEX,
      free: false,
    });

    // ---- pocket between a display heading and the block to its right ----
    // The heading is measured once: its ink box is the document-layout box, so
    // the pocket stays anchored to the page rather than the scroll position.
    const pocket = (id: string, headSel: string, rightSel: string, tex: string, fromF = 0.56, toF = 0.24) => {
      const h = inkRect(qs(headSel));
      const right = rectOf(rightSel) ?? inkRect(qs(rightSel));
      if (!h || !right) return null;
      const ay = (h[1] + h[3]) / 2;
      const st: Station = {
        id,
        from: ay - fromF * H,
        to: ay - toF * H,
        x: (h[2] + right[0]) / 2,
        y: ay,
        doc: true,
        pref: leadPref,
        o: 1,
        tex,
        free: true,
      };
      out.push(st);
      return st;
    };

    /** A docking chapter: the cube lives in the empty gutter left of a run of
     *  cards, tracked to the viewport so it stays beside them as they scroll. */
    const dock = (id: string, cards: Rect4[], from: number, to: number, tex: string): Station => {
      const st: Station = {
        id,
        from,
        to,
        x: Math.min(...cards.map((r) => r[0])) / 2,
        y: 0.47 * H,
        doc: false,
        pref: Math.round(Math.min(0.2 * H, 0.12 * W)),
        o: 1,
        tex,
        free: true,
      };
      out.push(st);
      return st;
    };

    pocket("workLead", "#work h2.display", "#work .work-lead p", "#work h2.display");

    const projects = qsa(".project").map(docRect).filter(Boolean) as Rect4[];
    let workDock: Station | null = null;
    if (projects.length) {
      const sp = span(projects);
      workDock = dock("workDock", projects, sp.top - 0.24 * H, sp.bot - 0.62 * H, "#work h2.display");
    }

    // ---- journey: the column between the intro and the timeline ----
    const jIntro = qs(".journey-intro");
    const jItems = qsa(".timeline-item").map(docRect).filter(Boolean) as Rect4[];
    const journeyStation: Station = {
      id: "journey",
      from: 0,
      to: 0,
      x: 0,
      y: 0,
      doc: true,
      pref: leadPref,
      o: 1,
      tex: "#journey h2.display",
      free: true,
    };
    let hasJourney = false;
    if (jIntro && jItems.length) {
      const ji = inkRect(jIntro) ?? docRect(jIntro);
      const jt = union([docRect(qs(".timeline-wrap")), union(jItems)]);
      if (ji && jt) {
        const ay = (Math.min(ji[1], jt[1]) + Math.max(ji[3], jt[3])) / 2;
        journeyStation.from = ay - 0.56 * H;
        journeyStation.to = ay - 0.24 * H;
        journeyStation.x = (ji[2] + Math.min(...jItems.map((r) => r[0]))) / 2;
        journeyStation.y = ay;
        hasJourney = true;
      }
    }

    // ---- about: the glass hides while the pinned film plays ----------
    const scene = rectOf(".about-scene");
    const aboutFrom = scene ? scene[1] - 0.86 * H : hasJourney ? journeyStation.from - 0.5 * H : 0;
    // The pinned film ends when the sticky stage lets go: scene bottom − 1 viewport.
    const aboutTo = scene ? scene[3] - H + 40 : hasJourney ? journeyStation.from - 0.3 * H : maxScroll;
    const aboutOut: Station = {
      id: "aboutOut",
      from: aboutFrom,
      to: aboutTo,
      x: 0,
      y: 0.47 * H,
      doc: false,
      pref: 0,
      o: 0,
      tex: "#work h2.display",
      free: true,
    };

    // ---- services ----
    const servicesLead: Station = {
      id: "servicesLead",
      from: 0,
      to: 0,
      x: 0,
      y: 0,
      doc: true,
      pref: leadPref,
      o: 1,
      tex: "#services h2.display",
      free: true,
    };
    let hasServicesLead = false;
    {
      const h = inkRect(qs("#services h2.display"));
      const right = rectOf("#services .services-lead p");
      if (h && right) {
        const ay = (h[1] + h[3]) / 2;
        servicesLead.from = ay - 0.56 * H;
        servicesLead.to = ay - 0.24 * H;
        servicesLead.x = (h[2] + right[0]) / 2;
        servicesLead.y = ay;
        hasServicesLead = true;
      }
    }

    const svcCards = qsa(".service-card").map(docRect).filter(Boolean) as Rect4[];
    let svcDock: Station | null = null;
    if (svcCards.length) {
      const sp = span(svcCards);
      svcDock = dock("svcDock", svcCards, sp.top - 0.24 * H, sp.bot - 0.62 * H, "#services h2.display");
    }

    const faqHead: Station = {
      id: "faqHead",
      from: 0,
      to: 0,
      x: 0,
      y: 0,
      doc: true,
      pref: leadPref,
      o: 1,
      tex: ".faq-head h3",
      free: true,
    };
    let hasFaq = false;
    {
      const h = inkRect(qs(".faq-head h3"));
      const right = rectOf(".faq-head > p");
      if (h && right) {
        const ay = (h[1] + h[3]) / 2;
        faqHead.from = ay - 0.56 * H;
        faqHead.to = ay - 0.24 * H;
        faqHead.x = (h[2] + right[0]) / 2;
        faqHead.y = ay;
        hasFaq = true;
      }
    }

    const faqItems = qsa(".faq-item").map(docRect).filter(Boolean) as Rect4[];
    let faqDock: Station | null = null;
    if (faqItems.length) {
      const sp = span(faqItems);
      faqDock = dock("faqDock", faqItems, sp.top - 0.24 * H, sp.bot - 0.62 * H, ".faq-head h3");
    }

    const cols = qsa(".toolkit-col").map(docRect).filter(Boolean) as Rect4[];
    const tk = rectOf(".toolkit");
    let toolkitDock: Station | null = null;
    if (cols.length && tk) toolkitDock = dock("toolkitDock", cols, tk[1] - 0.24 * H, tk[3] - 0.62 * H, "#journey h2.display");

    // ---- contact: between copy and form, then over the footer -------
    let contactLead: Station | null = null;
    {
      const h = inkRect(qs("#contact h2.display"));
      const form = rectOf(".contact-form");
      if (h && form) {
        const ay = (h[1] + h[3]) / 2;
        contactLead = {
          id: "contactLead",
          from: ay - 0.56 * H,
          to: ay - 0.16 * H,
          x: (h[2] + form[0]) / 2,
          y: ay,
          doc: true,
          pref: leadPref,
          o: 1,
          tex: "#contact h2.display",
          free: true,
        };
      }
    }
    // The contact coda: the empty band under the form, above the footer.
    const footer = rectOf(".site-footer");
    const formRect = rectOf(".contact-form");
    const codaY = formRect && footer ? (formRect[3] + footer[1]) / 2 : maxScroll + 0.5 * H;
    const contactEnd: Station = {
      id: "contactEnd",
      from: 1e9,
      to: 1e9,
      x: formRect ? (formRect[0] + formRect[2]) / 2 : W / 2,
      y: codaY,
      doc: true,
      pref: leadPref,
      o: 1,
      tex: "#contact h2.display",
      free: true,
    };

    // ---- refine every free anchor against the obstacle map -----------
    // Each anchor is evaluated at the scroll depth where it is actually seen.
    const anchors: Station[] = [];
    for (const st of out) if (st.free) anchors.push(st);
    if (hasServicesLead) anchors.push(servicesLead);
    if (hasFaq) anchors.push(faqHead);
    if (hasJourney) anchors.push(journeyStation);
    if (contactLead) anchors.push(contactLead);
    anchors.push(contactEnd);

    for (const st of anchors) {
      if (st.doc) {
        const rg = refine(st.x, st.y, hardObs, st.pref);
        st.x = rg.x;
        st.y = rg.y;
        st.pref = rg.size;
      } else if (st.id.endsWith("Dock")) {
        const rg = refineDock(st.x, st.y, st.from, st.to, st.pref);
        st.x = rg.x;
        st.y = rg.y;
        st.pref = rg.size;
      }
    }

    // The About hide-spot matches the work gutter so the cube just fades out
    // where it already sits.
    if (workDock) {
      aboutOut.x = workDock.x;
      aboutOut.y = workDock.y;
      aboutOut.pref = workDock.pref;
    } else {
      aboutOut.x = clamp(W * 0.04, 4, laneRight());
    }

    // ---- fixed viewing order + ripple so windows never overlap ---------
    const ordered: (Station | null)[] = [
      ...out.filter((s) => s.id === "hero"),
      ...out.filter((s) => s.id === "workLead"),
      workDock,
      aboutOut,
      hasServicesLead ? servicesLead : null,
      svcDock,
      hasFaq ? faqHead : null,
      faqDock,
      hasJourney ? journeyStation : null,
      toolkitDock,
      contactLead,
      contactEnd,
    ];
    const seq = ordered.filter(Boolean) as Station[];
    seq.forEach((st, i) => {
      const isLast = i === seq.length - 1;
      st.from = clamp(st.from, 0, maxScroll);
      st.to = isLast ? maxScroll : clamp(Math.max(st.to, st.from), st.from, maxScroll);
    });
    let ripple = 0;
    for (let i = 1; i < seq.length; i++) {
      const prev = seq[i - 1];
      const st = seq[i];
      const naturalFrom = st.from + ripple;
      const push = Math.max(0, prev.to + 14 - naturalFrom);
      ripple += push;
      st.from = naturalFrom + push;
      st.to = st.id === "contactEnd" ? maxScroll : st.to + ripple;
      if (st.to < st.from) st.to = st.from;
    }
    stations = seq;

    // Track the current replica source so text changes force a redraw.
    replicaSrcBox = inkRect(qs(replicaTex || HERO_TEX));
  };

  /* ---- target sampling --------------------------------------------- */

  const stationPoint = (st: Station, s: number) => ({ x: st.x, y: st.doc ? st.y : st.y + s });

  const sampleTarget = (s: number) => {
    if (!stations.length) return null;
    let A = stations[0];
    let B: Station | null = null;
    let t = 0;
    if (s > A.from) {
      for (let i = 0; i < stations.length; i++) {
        const st = stations[i];
        if (s <= st.to) {
          A = st;
          B = null;
          break;
        }
        const nx = stations[i + 1];
        if (!nx) {
          A = st;
          B = null;
          break;
        }
        if (s < nx.from) {
          A = st;
          B = nx;
          t = (s - st.to) / Math.max(1, nx.from - st.to);
          break;
        }
      }
    }
    const pa = stationPoint(A, s);
    if (!B) {
      return { x: pa.x, y: pa.y, size: A.pref, o: A.o, tex: A.tex, freeW: A.free ? 1 : 0, id: A.id };
    }
    const ts = smooth01(t);
    const pb = stationPoint(B, s);
    const fws = smooth01(Math.min(1, ts / 0.45));
    const fa = A.free ? 1 : 0;
    const fb = B.free ? 1 : 0;
    const arc = Math.sin(Math.PI * ts);
    const o0 = A.o + (B.o - A.o) * ts;
    return {
      x: pa.x + (pb.x - pa.x) * ts,
      y: pa.y + (pb.y - pa.y) * ts,
      size: (A.pref + (B.pref - A.pref) * ts) * (1 - 0.44 * arc),
      // the block lightens as it hops between resting spots
      o: o0 * (1 - 0.46 * arc),
      tex: ts < 0.5 ? A.tex : B.tex,
      freeW: fa + (fb - fa) * fws,
      id: ts < 0.5 ? A.id : B.id,
    };
  };

  /** Screen-space safety net: keep the cube exactly where the stations put it
   *  (they already avoid every obstacle), but never let the smoothed motion
   *  carry it onto copy — push it out of anything in the current band and cap
   *  the size to the room that is actually there. */
  const resolveDoc = (x: number, y: number, size: number, strength: number, sy: number) => {
    if (strength <= 0.001) return { x, y, size };
    const lo = sy - 30;
    const hi = sy + H + 30;
    const hard = hardObs.filter((r) => r[3] > lo && r[1] < hi);
    const railRect: Rect4 = [laneRight(), sy - 400, W + 400, sy + H + 400];
    const headRect: Rect4 = [0, sy - 400, W, sy + headerBottom()];
    const hardView = [...hard, railRect];
    let px = x;
    let py = y;
    let sz = size;
    const fit0 = fitAt(px, py, hardView, sz);
    if (fit0 < sz) sz = Math.max(24, fit0 + (sz - fit0) * (1 - strength));
    const need = (R * sz + 6) * strength;
    for (let it = 0; it < 4; it++) {
      // the header band only ever pushes down; content pushes any direction
      const c0 = nearestInfo(px, py, hardView);
      const c1 = nearestInfo(px, py, [headRect]);
      const useHead = c1.d < c0.d;
      const c = useHead ? c1 : c0;
      const list = useHead ? [headRect] : hardView;
      if (c.d >= need || c.i < 0) break;
      if (c.d < 0.5) {
        const r = list[c.i];
        const dl = px - r[0];
        const dr = r[2] - px;
        const dt = py - r[1];
        const db = r[3] - py;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) px = r[0] - need;
        else if (m === dr) px = r[2] + need;
        else if (m === dt) py = r[1] - need;
        else py = r[3] + need;
      } else {
        const vx = px - c.cx;
        const vy = py - c.cy;
        const l = Math.hypot(vx, vy) || 1;
        px = c.cx + (vx / l) * need;
        py = c.cy + (vy / l) * need;
      }
    }
    const room = (nearest(px, py, hardView) - 8) / R;
    if (room < sz) sz = Math.max(24, sz + (room - sz) * strength);
    return { x: px, y: py, size: sz };
  };

  /* ---- heading replica -------------------------------------------- */

  // The glass refracts a rasterised replica of the current section's heading.
  // Every line is measured straight off the DOM (font, tracking, rect) and
  // re-drawn on the offscreen canvas, centred under the cube — the lens always
  // has the section's own letters to bend.
  const drawReplica = () => {
    const cw = bgCanvas.width;
    const ch = bgCanvas.height;
    const ctx = bgCtx;
    if (!ctx || !cw || !ch) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cw, ch);

    const src = qs<HTMLElement>(replicaTex || HERO_TEX);
    if (!src) {
      bgTex.needsUpdate = true;
      return;
    }
    return withRestLayout(() => {
    const scaleX = cw / W;
    const scaleY = ch / H;
    const cubeLocalX = cur.x * scaleX;
    const cubeLocalY = cur.y * scaleY;

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    type Run = { text: string; x: number; y: number; font: string; ls: string; size: number; em: boolean };
    const runs: Run[] = [];

    const measure = (node: Text, parent: HTMLElement) => {
      const text = node.textContent ?? "";
      const cs = getComputedStyle(parent);
      const size = parseFloat(cs.fontSize) || 16;
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const ls = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
      ctx.font = font;
      if ("letterSpacing" in ctx) ctx.letterSpacing = ls;
      const m = ctx.measureText("Hg");
      const asc = m.fontBoundingBoxAscent || size * 0.8;
      const desc = m.fontBoundingBoxDescent || size * 0.2;
      const re = /\S+/g;
      let match: RegExpExecArray | null;
      while ((match = re.exec(text))) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const rects = Array.from(range.getClientRects());
        if (!rects.length) continue;
        const r = rects[0];
        runs.push({
          text: match[0],
          x: r.left,
          y: r.top + (asc / (asc + desc)) * r.height,
          font,
          ls,
          size,
          em: parent.tagName === "EM",
        });
      }
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    };

    const walk = (el: Element) => {
      el.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          if ((n.textContent ?? "").trim()) measure(n as Text, el as HTMLElement);
        } else if (n.nodeType === 1) walk(n as Element);
      });
    };
    walk(src);
    if (!runs.length) {
      bgTex.needsUpdate = true;
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const r of runs) {
      ctx.font = r.font;
      if ("letterSpacing" in ctx) ctx.letterSpacing = r.ls;
      const w = ctx.measureText(r.text).width;
      if (r.x < minX) minX = r.x;
      if (r.x + w > maxX) maxX = r.x + w;
      if (r.y - r.size * 0.8 < minY) minY = r.y - r.size * 0.8;
      if (r.y + r.size * 0.25 > maxY) maxY = r.y + r.size * 0.25;
    }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    // Centre the text block under the cube (clamped to the canvas).
    const shiftX = clamp(cubeLocalX - ((minX + maxX) / 2) * scaleX, -cw * 0.55, cw * 0.55);
    const shiftY = clamp(cubeLocalY - ((minY + maxY) / 2) * scaleY, -ch * 0.5, ch * 0.5);

    for (const r of runs) {
      ctx.font = r.font;
      if ("letterSpacing" in ctx) ctx.letterSpacing = r.ls;
      const x0 = r.x * scaleX + shiftX;
      const y0 = r.y * scaleY + shiftY;
      if (r.em) {
        const w = ctx.measureText(r.text).width;
        const grad = ctx.createLinearGradient(x0, 0, x0 + w, 0);
        grad.addColorStop(0, "#f0d391");
        grad.addColorStop(0.5, "#d9b46a");
        grad.addColorStop(1, "#c9a48f");
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = "#e9e9e9";
      }
      ctx.fillText(r.text, x0, y0);
    }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    bgTex.needsUpdate = true;
    });
  };

  const refreshReplica = (now: number, force: boolean) => {
    // The refracted heading follows the station the block is resting on, and
    // swaps at the nadir of each hop (see sampleTarget).
    const tex = tgt.tex || HERO_TEX;
    if (tex !== replicaTex) {
      replicaTex = tex;
      replicaKey = "";
    }
    const src = replicaSrcBox;
    const key = [
      Math.round(cur.x / 36),
      Math.round(cur.y / 36),
      Math.round(cur.size / 40),
      src ? Math.round(src[0] / 8) : 0,
      src ? Math.round(src[1] / 8) : 0,
      src ? Math.round((src[2] - src[0]) / 8) : 0,
      W,
      H,
    ].join("|");
    if (!force && key === replicaKey) return;
    if (!force && now - replicaAt < 0.05) return;
    replicaKey = key;
    replicaAt = now;
    drawReplica();
  };

  /* ---- layout ------------------------------------------------------ */

  const layout = () => {
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);

    camera.aspect = W / H;
    camera.updateProjectionMatrix();

    const bw = Math.max(1, Math.floor(W * dpr));
    const bh = Math.max(1, Math.floor(H * dpr));
    rtBack.setSize(bw, bh);
    rtFront.setSize(bw, bh);

    // The replica is only ever seen through the glass, so cap its resolution.
    const bgScale = Math.min(1, 1000 / W);
    bgCanvas.width = Math.max(1, Math.round(W * dpr * bgScale));
    bgCanvas.height = Math.max(1, Math.round(H * dpr * bgScale));

    backMat.uniforms.uResolution.value.set(bw, bh);
    frontMat.uniforms.uResolution.value.set(bw, bh);

    visH = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * 10;
    visW = visH * camera.aspect;

    stationsDirty = true;
    replicaKey = "";
  };

  /* ---- model loading ---------------------------------------------- */

  const draw = () => {
    if (!cube.visible) {
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.setRenderTarget(rtBack);
      renderer.render(bgScene, bgCamera);
      renderer.setRenderTarget(rtFront);
      renderer.render(bgScene, bgCamera);
      renderer.setRenderTarget(null);
      return;
    }

    // 1) backdrop → rtBack
    renderer.setRenderTarget(rtBack);
    renderer.render(bgScene, bgCamera);

    // 2) backdrop + back faces → rtFront
    renderer.setRenderTarget(rtFront);
    renderer.render(bgScene, bgCamera);
    renderer.autoClear = false;
    cube.material = backMat;
    renderer.render(scene, camera);
    renderer.autoClear = true;

    // 3) the cube alone on the transparent screen (the backdrop text stays in
    //    the render targets — only the glass is composited over the page)
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.autoClear = false;
    cube.material = frontMat;
    renderer.render(scene, camera);
    renderer.autoClear = true;
  };

  const installGeometry = (geo: ThreeBufferGeometry) => {
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (bb) {
      const centre = new Vector3();
      bb.getCenter(centre);
      geo.translate(-centre.x, -centre.y, -centre.z);
      geo.computeBoundingBox();
      const size = new Vector3();
      geo.boundingBox?.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      geo.scale(1 / maxDim, 1 / maxDim, 1 / maxDim);
      geo.computeBoundingSphere();
    }
    cube.geometry.dispose();
    cube.geometry = geo;
    cube.visible = true;
    spinner.rotation.set(-0.42, 0.62, 0.18);
    draw();
    host.setAttribute("data-live", "");
  };

  const fallbackGeometry = () => {
    installGeometry(new RoundedBoxGeometry(1, 1, 1, 8, 0.12));
  };

  const loadModel = () => {
    const loader = new GLTFLoader();
    loader.load(
      MODEL_URL,
      (gltf) => {
        try {
          gltf.scene.updateMatrixWorld(true);
          const parts: ThreeBufferGeometry[] = [];
          gltf.scene.traverse((node) => {
            const m = node as unknown as {
              isMesh?: boolean;
              geometry?: ThreeBufferGeometry;
              matrixWorld: { elements: number[]; [key: string]: unknown };
            };
            if (!m.isMesh || !m.geometry) return;
            const g = m.geometry.clone() as unknown as ThreeBufferGeometry;
            g.deleteAttribute("uv");
            g.deleteAttribute("color");
            g.deleteAttribute("tangent");
            let merged = g;
            try {
              merged = mergeVertices(g, 1e-4) as unknown as ThreeBufferGeometry;
            } catch {
              merged = g;
            }
            merged.computeVertexNormals();
            merged.applyMatrix4(m.matrixWorld as never);
            parts.push(merged);
          });
          if (!parts.length) {
            fallbackGeometry();
            return;
          }
          const geo =
            parts.length === 1
              ? parts[0]
              : (mergeGeometries(parts, false) as unknown as ThreeBufferGeometry | null);
          if (!geo) {
            fallbackGeometry();
            return;
          }
          installGeometry(geo);
        } catch {
          fallbackGeometry();
        }
      },
      undefined,
      () => fallbackGeometry(),
    );
  };

  /* ---- interaction state ------------------------------------------ */

  const axisY = new Vector3(0, 1, 0);
  const axisX = new Vector3(1, 0, 0);
  const qStep = new Quaternion();

  const vel = { x: 0, y: 0 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let timeSinceRelease = 0;
  let driftBlend = 0;
  let spinRemaining = 0;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointerFine = window.matchMedia("(pointer: fine)").matches;
  const root = document.documentElement;

  const overCube = (e: PointerEvent) => {
    const half = 0.74 * cur.size;
    return half > 0 && cur.o > 0.2 && Math.hypot(e.clientX - cur.x, e.clientY - cur.y) <= half;
  };

  const isControl = (target: EventTarget | null) => {
    const el = target as Element | null;
    return !!el && !!el.closest("a, button, input, textarea, select, label, summary, [role='button']");
  };

  const onPointerMove = (e: PointerEvent) => {
    if (pointerFine && !reduceMotion) {
      const nx = (e.clientX / W) * 2 - 1;
      const ny = (e.clientY / H) * 2 - 1;
      leanX = nx;
      leanY = ny;
    }
    if (!dragging) {
      root.classList.toggle("is-glass-hover", !reduceMotion && e.pointerType !== "touch" && overCube(e) && !isControl(e.target));
      return;
    }
    const dx = (e.clientX - lastX) * 0.008;
    const dy = (e.clientY - lastY) * 0.008;
    lastX = e.clientX;
    lastY = e.clientY;
    qStep.setFromAxisAngle(axisY, dx);
    spinner.quaternion.premultiply(qStep);
    qStep.setFromAxisAngle(axisX, dy);
    spinner.quaternion.premultiply(qStep);
    spinner.quaternion.normalize();
    vel.x = dx;
    vel.y = dy;
    timeSinceRelease = 0;
    driftBlend = 0;
    if (reduceMotion) draw();
  };

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    root.classList.remove("is-glass-dragging");
    root.classList.remove("is-glass-hover");
    timeSinceRelease = 0;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (reduceMotion) return;
    if (e.pointerType === "touch") return; // keep vertical swipes scrolling on phones
    if (e.button !== 0) return;
    if (isControl(e.target)) return;
    if (!overCube(e)) return;
    e.preventDefault();
    dragging = true;
    root.classList.add("is-glass-dragging");
    root.classList.remove("is-glass-hover");
    lastX = e.clientX;
    lastY = e.clientY;
    vel.x = 0;
    vel.y = 0;
    spinRemaining = 0;
  };
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", endDrag);

  /* ---- render loop ------------------------------------------------ */

  let raf = 0;
  let running = true;
  let last = performance.now();
  // QA state cache — must be initialised before the first sync() below.
  let lastAttr = "";

  const sync = (nowS: number, dt: number, animate: boolean) => {
    const sy = window.scrollY;
    // Stations live in document coordinates, so layout changes (a font lands,
    // the page resizes, an FAQ item opens) are the only thing that moves them.
    // A slow periodic re-measure picks those up without costing frames.
    if (stationsDirty || nowS - measureAt > 0.8) {
      measureAt = nowS;
      stationsDirty = false;
      withRestLayout(() => {
        measureObstacles();
        measureStations();
      });
    }

    const t = sampleTarget(sy);
    if (!t) return;

    const res = resolveDoc(t.x, t.y, t.size, t.freeW, sy);

    // viewport coords + keep clear of the header and the flow rail
    const half = R * res.size;
    let xv = res.x;
    let yv = res.y - sy;
    const top = 82 + half;
    const bot = Math.max(top, H - 6 - half);
    yv = clamp(yv, top, bot);
    const maxX = Math.max(R * res.size + 4, W - 20 - half);
    const minX = Math.min(4 + half, maxX);
    xv = clamp(xv, minX, maxX);

    tgt.x = xv;
    tgt.y = yv;
    tgt.size = res.size;
    tgt.o = t.o;
    tgt.tex = t.tex;

    if (!curInit || !animate) {
      cur.x = tgt.x;
      cur.y = tgt.y;
      cur.size = tgt.size;
      cur.o = tgt.o;
      curInit = true;
    } else {
      const k = 1 - Math.exp(-dt / 0.1);
      const ks = 1 - Math.exp(-dt / 0.12);
      const ko = 1 - Math.exp(-dt / 0.22);
      cur.x += (tgt.x - cur.x) * k;
      cur.y += (tgt.y - cur.y) * k;
      cur.size += (tgt.size - cur.size) * ks;
      cur.o += (tgt.o - cur.o) * ko;
    }

    // shrink a little while travelling: the cube squeezes through gaps
    const lag = Math.hypot(tgt.x - cur.x, tgt.y - cur.y);
    const drawSize = cur.size * (1 - 0.3 * clamp(lag / Math.max(80, cur.size * 1.2), 0, 1));

    baseX = (cur.x / W - 0.5) * visW;
    baseY = (0.5 - cur.y / H) * visH;
    const lean = pointerFine && !reduceMotion && !dragging ? 1 : 0;
    pivot.position.set(baseX + leanX * 0.07 * lean, baseY - leanY * 0.045 * lean, 0);
    pivot.scale.setScalar((drawSize / H) * visH);
    canvas.style.opacity = cur.o < 0.004 ? "0" : cur.o > 0.999 ? "" : cur.o.toFixed(3);

    refreshReplica(nowS, false);
    publishState();

    if (W > 900 && cur.o > 0.01 && cube.visible) draw();
    else if (!cube.visible || cur.o <= 0.01) {
      renderer.setRenderTarget(null);
      renderer.clear();
    }
  };

  const step = (dt: number, now: number) => {
    backMat.uniforms.uTime.value = now;
    frontMat.uniforms.uTime.value = now;

    if (!dragging) {
      timeSinceRelease += dt;

      if (Math.abs(spinRemaining) > 0.0005) {
        const part = spinRemaining * Math.min(1, 0.09 * dt * 60);
        qStep.setFromAxisAngle(axisY, part);
        spinner.quaternion.premultiply(qStep);
        spinner.quaternion.normalize();
        spinRemaining -= part;
      }

      if (Math.abs(vel.x) > 0.00001 || Math.abs(vel.y) > 0.00001) {
        qStep.setFromAxisAngle(axisY, vel.x);
        spinner.quaternion.premultiply(qStep);
        qStep.setFromAxisAngle(axisX, vel.y);
        spinner.quaternion.premultiply(qStep);
        spinner.quaternion.normalize();
        const damp = Math.pow(0.94, dt * 60);
        vel.x *= damp;
        vel.y *= damp;
      }

      if (timeSinceRelease > 0.6 && spinRemaining < 0.0005) {
        driftBlend = Math.min(1, driftBlend + dt / 1.0);
        if (driftBlend > 0) {
          qStep.setFromAxisAngle(axisY, 0.0035 * dt * 60 * driftBlend);
          spinner.quaternion.premultiply(qStep);
          qStep.setFromAxisAngle(axisX, 0.0012 * dt * 60 * driftBlend);
          spinner.quaternion.premultiply(qStep);
          spinner.quaternion.normalize();
        }
      }
    }

    sync(now, dt, true);
  };

  const tick = (t: number) => {
    raf = 0;
    if (!running) return;
    const now = t * 0.001;
    let dt = now - last;
    last = now;
    if (!Number.isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);
    step(dt, now);
    if (!document.hidden) raf = window.requestAnimationFrame(tick);
  };

  const start = () => {
    if (!running || raf || reduceMotion || document.hidden) return;
    last = performance.now();
    raf = window.requestAnimationFrame(tick);
  };

  const stop = () => {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  };

  const onVisibility = () => {
    if (document.hidden) stop();
    else start();
  };

  /* ---- wire up ---------------------------------------------------- */

  layout();
  cur.x = W * 0.565;
  cur.y = H * 0.47;
  cur.size = Math.min(H * 0.385, W * 0.235);
  cur.o = 1;
  measureObstacles();
  measureStations();
  drawReplica();
  loadModel();

  // Fonts + entrance animations change the heading metrics: re-measure and
  // redraw the replica once they have landed.
  const settleTimers: number[] = [];
  const redrawSoon = () => {
    if (!running) return;
    replicaKey = "";
    stationsDirty = true;
    withRestLayout(() => {
      measureObstacles();
      measureStations();
      drawReplica();
    });
    if (reduceMotion) draw();
  };
  const lineEls = Array.from(document.querySelectorAll<HTMLElement>(".hero h1 .line"));
  const onAnimEnd = () => {
    settleTimers.push(window.setTimeout(redrawSoon, 60));
  };
  lineEls.forEach((el) => el.addEventListener("animationend", onAnimEnd));
  settleTimers.push(window.setTimeout(redrawSoon, 1500));
  if (document.fonts?.ready) void document.fonts.ready.then(() => settleTimers.push(window.setTimeout(redrawSoon, 80)));

  backMat.uniforms.uTime.value = 2.4;
  frontMat.uniforms.uTime.value = 2.4;
  sync(last * 0.001, 1 / 60, false);

  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => layout()) : null;
  resizeObserver?.observe(host);
  const onResize = () => {
    layout();
    if (reduceMotion) {
      sync(performance.now() * 0.001, 1 / 60, false);
      draw();
    }
  };
  window.addEventListener("resize", onResize);

  let rmFrame = 0;
  const onScrollRM = () => {
    if (rmFrame) return;
    rmFrame = window.requestAnimationFrame(() => {
      rmFrame = 0;
      sync(performance.now() * 0.001, 1 / 60, false);
      draw();
    });
  };

  if (reduceMotion) {
    // Still frames only — a pleasant resting pose; the block still hops to
    // each section's spot as the page scrolls (no interpolation, no spin).
    spinner.rotation.set(-0.42, 0.62, 0.18);
    sync(last * 0.001, 1 / 60, false);
    draw();
    window.addEventListener("scroll", onScrollRM, { passive: true });
  } else {
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  // Lightweight state readout for QA: the layer carries where the block is
  // and which station it is resting on as data attributes (position/size are
  // written whenever they change by more than a pixel).
  function publishState() {
    const state = `${Math.round(cur.x)},${Math.round(cur.y)},${Math.round(cur.size)},${cur.o.toFixed(2)},${tgt.tex}`;
    if (state === lastAttr) return;
    lastAttr = state;
    host.dataset.station = tgt.tex;
    host.dataset.x = String(Math.round(cur.x));
    host.dataset.y = String(Math.round(cur.y));
    host.dataset.size = String(Math.round(cur.size));
    host.dataset.opacity = cur.o.toFixed(2);
  }

  return () => {
    running = false;
    stop();
    if (rmFrame) window.cancelAnimationFrame(rmFrame);
    window.removeEventListener("scroll", onScrollRM);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
    window.removeEventListener("blur", endDrag);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    root.classList.remove("is-glass-dragging", "is-glass-hover");
    lineEls.forEach((el) => el.removeEventListener("animationend", onAnimEnd));
    settleTimers.forEach((id) => window.clearTimeout(id));
    resizeObserver?.disconnect();
    bgQuad.geometry.dispose();
    bgMat.dispose();
    bgTex.dispose();
    cube.geometry.dispose();
    backMat.dispose();
    frontMat.dispose();
    rtBack.dispose();
    rtFront.dispose();
    renderer.dispose();
  };
}
