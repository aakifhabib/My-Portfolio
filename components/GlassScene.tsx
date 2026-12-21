"use client";

import { useEffect, useRef } from "react";
import type { BufferGeometry as ThreeBufferGeometry } from "three";

/**
 * The "Design World" glass cuboid, layered into the hero.
 *
 * A rotatable, refractive glass block that floats between the hero copy and
 * the portrait. It refracts a rasterised replica of the hero's own headline
 * (measured straight off the DOM, so the cube reads as a lens over the page's
 * type) — the replica is drawn onto an offscreen 2D canvas and blitted as a
 * fullscreen quad, then bent by the cube's fragment shader with chromatic
 * dispersion (two passes: back faces, then front faces; screen-space
 * refraction; 16 slide iterations; 6 spectral bands).
 *
 * Additive to the hero: the DOM headline, portrait, buttons and nav stay
 * untouched. The canvas sits between the backdrop (z-index 0) and the copy
 * (z-index 2) with `pointer-events: none`, is screen-blended over the hero,
 * and only the cube itself is composited to the screen (the headline lives in
 * the render targets and is never painted directly).
 *
 *  - drag anywhere over the hero (mouse / pen, not on links or controls) to
 *    spin the cube; it keeps spinning with inertia and drifts when idle
 *  - `prefers-reduced-motion`: a single still frame, no loop, no dragging
 *  - hover: the cube leans a little toward the cursor on fine pointers
 *  - no WebGL / model fetch failure: removes nothing from the DOM; falls back
 *    to a rounded box, and on ≤900px the layer is hidden entirely by CSS
 */

const MODEL_URL =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260929_212926_92423081-b0e4-4f5a-b650-14af6c05c058.glb";

export default function GlassScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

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
        /* no WebGL or the chunk failed — the CSS hero stays as fallback */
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
    <div className="hero-glass" ref={hostRef} aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}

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

  // Transparent outside the cube: the layer composites over the hero with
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

  /* ---- background headline: 2D canvas → CanvasTexture ------------ */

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

  /* ---- layout ------------------------------------------------------ */

  let W = 1;
  let H = 1;
  let baseX = 0;
  let baseY = 0;
  let cubeCssX = 0;
  let cubeCssY = 0;

  // The glass refracts a replica of the hero's real headline. Every line
  // is measured straight off the DOM (font, tracking, rect) and re-drawn at the
  // page's own coordinates, so the cube reads as a lens laid over the type
  // rather than a second headline. The block is then nudged so its centre sits
  // under the cube — the lens always has letters to bend.
  const drawHeadline = () => {
    const cw = bgCanvas.width;
    const ch = bgCanvas.height;
    const ctx = bgCtx;
    if (!ctx || !cw || !ch) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cw, ch);

    const h1 = document.querySelector<HTMLElement>(".hero h1");
    if (!h1) return;
    const hostRect = host.getBoundingClientRect();
    if (!hostRect.width || !hostRect.height) return;

    const scaleX = cw / hostRect.width;
    const scaleY = ch / hostRect.height;
    const toLocalX = (x: number) => (x - hostRect.left) * scaleX;
    const toLocalY = (y: number) => (y - hostRect.top) * scaleY;

    // The cube's centre, in this canvas's own pixels.
    const cubeLocalX = cubeCssX * scaleX;
    const cubeLocalY = cubeCssY * scaleY;

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    // Collect every text run with its absolute rect + style, then shift.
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
    walk(h1);
    if (!runs.length) return;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const r of runs) {
      minX = Math.min(minX, toLocalX(r.x));
      maxX = Math.max(maxX, toLocalX(r.x) + ctx.measureText(r.text).width);
      minY = Math.min(minY, toLocalY(r.y) - r.size * 0.8);
      maxY = Math.max(maxY, toLocalY(r.y) + r.size * 0.25);
    }
    // The block is pulled toward the cube (which sits right of centre) so the
    // glass always overlaps some letters; never shifted more than a third of
    // the canvas.
    const shiftX = Math.max(-cw * 0.42, Math.min(cw * 0.42, cubeLocalX - (minX + maxX) / 2));
    const shiftY = Math.max(-ch * 0.22, Math.min(ch * 0.22, cubeLocalY - (minY + maxY) / 2));

    for (const r of runs) {
      ctx.font = r.font;
      if ("letterSpacing" in ctx) ctx.letterSpacing = r.ls;
      if (r.em) {
        const x0 = toLocalX(r.x) + shiftX;
        const w = ctx.measureText(r.text).width;
        const grad = ctx.createLinearGradient(x0, 0, x0 + w, 0);
        grad.addColorStop(0, "#f0d391");
        grad.addColorStop(0.5, "#d9b46a");
        grad.addColorStop(1, "#c9a48f");
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = "#e9e9e9";
      }
      ctx.fillText(r.text, toLocalX(r.x) + shiftX, toLocalY(r.y) + shiftY);
    }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";

    bgTex.needsUpdate = true;
  };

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

    bgCanvas.width = Math.round(W * dpr);
    bgCanvas.height = Math.round(H * dpr);

    backMat.uniforms.uResolution.value.set(bw, bh);
    frontMat.uniforms.uResolution.value.set(bw, bh);

    const mobile = W < 768 || W / H < 1;
    const visH = 2 * Math.tan((camera.fov * Math.PI) / 180 / 2) * 10;
    const visW = visH * camera.aspect;
    // The hero copy sits on the left and the portrait on the right; the cube
    // parks in the open gap between them (a touch right of centre) so it never
    // fights the DOM headline.
    const sx = mobile ? 0.5 : 0.565;
    const sy = mobile ? 0.45 : 0.47;
    baseX = (sx - 0.5) * visW;
    baseY = (0.5 - sy) * visH;
    pivot.position.set(baseX, baseY, 0);
    cubeCssX = sx * W;
    cubeCssY = sy * H;

    const px = Math.min(H * 0.385, W * (mobile ? 0.42 : 0.235));
    pivot.scale.setScalar((px / H) * visH);

    // Rasterise the headline replica *after* the cube centre is known so the
    // text block shifts under the glass on the very first frame.
    drawHeadline();
  };

  /* ---- model loading ---------------------------------------------- */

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

  const heroEl = host.parentElement;

  const onPointerDown = (e: PointerEvent) => {
    if (reduceMotion) return;
    dragging = true;
    host.classList.add("is-dragging");
    lastX = e.clientX;
    lastY = e.clientY;
    vel.x = 0;
    vel.y = 0;
    spinRemaining = 0;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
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
  };

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    host.classList.remove("is-dragging");
    heroEl?.classList.remove("is-grabbing");
    timeSinceRelease = 0;
  };

  const onHeroDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") return; // keep vertical swipes scrolling on phones
    const target = e.target as Element | null;
    if (target && target.closest("a, button, input, textarea, select, label, summary")) return;
    if (e.button !== 0) return;
    // Stop the gesture from selecting the hero copy while the cube spins.
    e.preventDefault();
    heroEl?.classList.add("is-grabbing");
    onPointerDown(e);
  };
  heroEl?.addEventListener("pointerdown", onHeroDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  /* ---- render loop ------------------------------------------------ */

  let raf = 0;
  let running = true;
  let inView = true;
  let last = performance.now();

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
    //    the render targets — only the glass is composited over the hero)
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.autoClear = false;
    cube.material = frontMat;
    renderer.render(scene, camera);
    renderer.autoClear = true;
  };

  const step = (dt: number, now: number) => {
    backMat.uniforms.uTime.value = now;
    frontMat.uniforms.uTime.value = now;

    if (dragging) return;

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
    draw();
    if (inView && !document.hidden && !reduceMotion) {
      raf = window.requestAnimationFrame(tick);
    }
  };

  const start = () => {
    if (!running || raf || reduceMotion || !inView || document.hidden) return;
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
  loadModel();

  // The entrance animation translates/clips the headline, so re-rasterise the
  // replica once it has landed (and once the real webfonts are in).
  const redrawSoon = () => {
    if (!running) return;
    drawHeadline();
    draw();
  };
  const settleTimers: number[] = [];
  const lineEls = Array.from(document.querySelectorAll<HTMLElement>(".hero h1 .line"));
  const onAnimEnd = () => {
    settleTimers.push(window.setTimeout(redrawSoon, 60));
  };
  lineEls.forEach((el) => el.addEventListener("animationend", onAnimEnd));
  settleTimers.push(window.setTimeout(redrawSoon, 1500));
  if (document.fonts?.ready) void document.fonts.ready.then(() => settleTimers.push(window.setTimeout(redrawSoon, 80)));

  // First frame straight away so there is never an empty flash; `data-live`
  // (which fades the layer in) is set when the cube geometry is installed —
  // from the GLB, or the rounded-box fallback if the fetch fails.
  backMat.uniforms.uTime.value = 2.4;
  frontMat.uniforms.uTime.value = 2.4;
  draw();

  const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => layout()) : null;
  resizeObserver?.observe(host);
  const onResize = () => layout();
  window.addEventListener("resize", onResize);

  let intersection: IntersectionObserver | null = null;
  if (reduceMotion) {
    // One still frame only — a pleasant resting pose.
    spinner.rotation.set(-0.42, 0.62, 0.18);
    draw();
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

  // Hover: the cube leans toward the cursor (fine pointers only).
  const onHostMove = (e: PointerEvent) => {
    if (reduceMotion || !pointerFine || dragging) return;
    const rect = host.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pivot.position.x = baseX + nx * 0.07;
    pivot.position.y = baseY - ny * 0.045;
  };
  const onHostLeave = () => {
    pivot.position.x = baseX;
    pivot.position.y = baseY;
  };
  host.addEventListener("pointermove", onHostMove);
  host.addEventListener("pointerleave", onHostLeave);

  return () => {
    running = false;
    stop();
    host.removeEventListener("pointermove", onHostMove);
    host.removeEventListener("pointerleave", onHostLeave);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    lineEls.forEach((el) => el.removeEventListener("animationend", onAnimEnd));
    settleTimers.forEach((id) => window.clearTimeout(id));
    heroEl?.removeEventListener("pointerdown", onHeroDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", endDrag);
    intersection?.disconnect();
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
