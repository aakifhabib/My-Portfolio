/**
 * Digital-rain engine for the Contact slab (see components/MatrixRain.tsx).
 *
 * The original backdrop painted one wrapped column of text per `.matrix-column`
 * and slid the whole run down the page, which reads as flat wallpaper. This
 * engine replaces it with a real simulation drawn on a canvas above the
 * supplied markup:
 *
 *   - the look is the on-screen hacker terminal from the films: classic
 *     phosphor-green glyph streams (katakana + digits + latin) with white-hot
 *     heads, edge to edge across the whole slab. Three depth planes (deep
 *     green / phosphor green / bright green) each hold independent streams — a
 *     falling head, an exponentially fading trail, per-cell glyph mutation at
 *     ~6 Hz, randomised spawn gaps and per-drop speed — so the field never
 *     falls in lockstep.
 *   - glyphs are pre-rendered into an atlas (the self-hosted kana subset, then
 *     digits, latin and symbols; some kana mirrored, like the film's title
 *     glyphs). A frame is only `drawImage` calls: no per-glyph text shaping.
 *     Heads draw from a hot atlas row plus an additive glow sprite.
 *   - the pointer pushes columns aside, lights the glyphs it passes and wakes
 *     the dormant glyphs around it. Moving it leaves expanding rings of lit
 *     glyphs, and scrolling briefly speeds the whole fall up.
 *   - focusing a form field calms the rain so typing stays legible.
 *   - reduced motion: one deterministic still frame, no loop.
 *   - narrow screens: two planes, capped DPR, 30 fps budget.
 *
 * Everything degrades: if a 2D context is unavailable the caller keeps the CSS
 * rain that is already in the markup.
 */

export type MatrixRain = {
  resize: () => void;
  start: () => void;
  stop: () => void;
  renderStill: () => void;
  setReducedMotion: (reduced: boolean) => void;
  setCompact: (compact: boolean) => void;
  setCalm: (calm: boolean) => void;
  refreshFonts: () => void;
  loadKana: () => void;
  setPointer: (x: number, y: number) => void;
  clearPointer: () => void;
  ripple: (x: number, y: number, strength?: number) => void;
  surge: () => void;
  destroy: () => void;
};

type GlyphSpec = { ch: string; mirror: boolean };

type LayerDef = {
  font: number;
  colW: number;
  rowH: number;
  speed: [number, number];
  len: [number, number];
  gap: [number, number];
  density: number;
  alpha: number;
  body: string;
  head: string;
  glow: string;
  parallax: number;
};

type Stream = {
  head: number;
  speed: number;
  len: number;
  active: boolean;
  on: boolean;
  wait: number;
  xOff: number;
  seed: number;
};

type Layer = {
  def: LayerDef;
  atlas: HTMLCanvasElement;
  tile: number;
  tileDev: number;
  sprite: HTMLCanvasElement;
  glowR: number;
  nRows: number;
  cols: Stream[];
  offsetX: number;
};

type Ripple = {
  x: number;
  y: number;
  age: number;
  dur: number;
  maxR: number;
  strength: number;
  r: number;
  a: number;
  seed: number;
};

const MONO_STACK =
  '"Matrix Kana", "Geist Mono Variable", "Geist Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

/** Kana-only subset of M PLUS 1 Code (SIL OFL), 5.7 KB. Its cmap holds only
 *  U+30A1..U+30F6, so digits and symbols still fall through to Geist Mono in
 *  the atlas. Loaded lazily, only when the rain engine actually mounts. */
const KANA_FONT_URL = "/fonts/matrix-kana.woff2";
const KANA_FAMILY = "Matrix Kana";

const OVERSCAN = 48;
const POINTER_R = 210;
const POINTER_R2 = POINTER_R * POINTER_R;
const POINTER_INV = 1 / POINTER_R;
const RING_W = 32;

const DESKTOP_LAYERS: LayerDef[] = [
  {
    // far plane: dim, deep green, slow — reads as depth behind the others
    font: 10,
    colW: 12,
    rowH: 14,
    speed: [2.5, 6],
    len: [6, 16],
    gap: [0.12, 1.8],
    density: 0.95,
    alpha: 0.34,
    body: "22,105,58",
    head: "120,220,150",
    glow: "30,150,80",
    parallax: 0.45,
  },
  {
    // mid plane: the body of the rain — classic phosphor green
    font: 14,
    colW: 15,
    rowH: 18,
    speed: [4, 9.5],
    len: [8, 22],
    gap: [0.25, 2.8],
    density: 0.82,
    alpha: 0.58,
    body: "44,175,92",
    head: "190,255,205",
    glow: "60,235,120",
    parallax: 0.8,
  },
  {
    // near plane: big, bright, fast — heads blow out to white-green
    font: 21,
    colW: 22,
    rowH: 27,
    speed: [6.5, 14],
    len: [10, 26],
    gap: [0.5, 3.6],
    density: 0.42,
    alpha: 0.84,
    body: "118,240,150",
    head: "235,255,240",
    glow: "150,255,175",
    parallax: 1.2,
  },
];

const COMPACT_LAYERS: LayerDef[] = [
  {
    // Phones stack the slab into one very tall, narrow column, so a stream has
    // to be much longer (and columns denser) to cover the same share of the
    // screen as on desktop.
    font: 13,
    colW: 13,
    rowH: 17,
    speed: [3.5, 8],
    len: [16, 40],
    gap: [0.02, 1.1],
    density: 0.95,
    alpha: 0.56,
    body: "44,175,92",
    head: "190,255,205",
    glow: "60,235,120",
    parallax: 0,
  },
  {
    font: 19,
    colW: 19,
    rowH: 25,
    speed: [6, 12],
    len: [16, 38],
    gap: [0.2, 2.0],
    density: 0.62,
    alpha: 0.78,
    body: "118,240,150",
    head: "235,255,240",
    glow: "150,255,175",
    parallax: 0,
  },
];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hashInt(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** True when the device can actually draw katakana (compare against a tofu). */
function kanaAvailable(): boolean {
  try {
    const probe = document.createElement("canvas");
    probe.width = 24;
    probe.height = 24;
    const c = probe.getContext("2d", { willReadFrequently: true });
    if (!c) return false;
    c.font = `500 20px ${MONO_STACK}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#fff";
    c.fillText("\u30a2", 12, 12);
    const withKana = c.getImageData(0, 0, 24, 24).data;
    c.clearRect(0, 0, 24, 24);
    c.fillText("\ue000", 12, 12);
    const withTofu = c.getImageData(0, 0, 24, 24).data;
    let ink = 0;
    let diff = 0;
    for (let i = 3; i < withKana.length; i += 4) {
      if (withKana[i] > 32) ink++;
      if (Math.abs(withKana[i] - withTofu[i]) > 20) diff++;
    }
    return ink > 12 && diff > ink * 0.25;
  } catch {
    return false;
  }
}

function glyphSpecs(hasKana: boolean): GlyphSpec[] {
  const out: GlyphSpec[] = [];
  if (hasKana) {
    for (let cp = 0x30a1; cp <= 0x30f6; cp++) out.push({ ch: String.fromCodePoint(cp), mirror: false });
    // The film's "mirrored kana" — a third of the set again, flipped.
    for (let cp = 0x30a1; cp <= 0x30f6; cp += 3) out.push({ ch: String.fromCodePoint(cp), mirror: true });
  }
  for (const ch of "0123456789") out.push({ ch, mirror: false });
  for (const ch of "ABCDEFGHJKLMNPQRSTUVWXYZ") out.push({ ch, mirror: false });
  for (const ch of ":=+-*<>|/\\#%$&?{}[]()") out.push({ ch, mirror: false });
  return out;
}

function buildAtlas(def: LayerDef, specs: GlyphSpec[], dpr: number) {
  const tile = Math.ceil(def.font * 1.5);
  const tileDev = Math.max(8, Math.round(tile * dpr));
  const atlas = document.createElement("canvas");
  atlas.width = specs.length * tileDev;
  atlas.height = tileDev * 2;
  const c = atlas.getContext("2d");
  if (!c) throw new Error("2d context unavailable");
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = `500 ${Math.max(8, def.font * dpr)}px ${MONO_STACK}`;
  const rows = [`rgb(${def.body})`, `rgb(${def.head})`];
  for (let row = 0; row < 2; row++) {
    c.fillStyle = rows[row];
    const cy = row * tileDev + tileDev / 2;
    for (let i = 0; i < specs.length; i++) {
      const cx = i * tileDev + tileDev / 2;
      const spec = specs[i];
      if (spec.mirror) {
        c.save();
        c.translate(cx, cy);
        c.scale(-1, 1);
        c.fillText(spec.ch, 0, 0);
        c.restore();
      } else {
        c.fillText(spec.ch, cx, cy);
      }
    }
  }
  return { atlas, tile, tileDev };
}

function buildGlow(def: LayerDef, dpr: number) {
  const r = Math.max(6, Math.ceil(def.font * 2.7));
  const size = Math.max(16, Math.round(r * 2 * dpr));
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const c = cv.getContext("2d");
  if (!c) throw new Error("2d context unavailable");
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${def.glow}, 0.85)`);
  g.addColorStop(0.2, `rgba(${def.glow}, 0.36)`);
  g.addColorStop(0.48, `rgba(${def.glow}, 0.1)`);
  g.addColorStop(1, `rgba(${def.glow}, 0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return { sprite: cv, r };
}

function makeStreams(def: LayerDef, nCols: number, nRows: number, rand: () => number): Stream[] {
  const cols: Stream[] = [];
  for (let i = 0; i < nCols; i++) {
    const on = rand() < def.density;
    const len = Math.max(4, Math.round(def.len[0] + rand() * (def.len[1] - def.len[0])));
    const active = on && rand() < 0.86;
    cols.push({
      head: active ? -len + rand() * (nRows + len * 2) : 0,
      speed: def.speed[0] + rand() * (def.speed[1] - def.speed[0]),
      len,
      active,
      on,
      wait: def.gap[0] + rand() * (def.gap[1] - def.gap[0]),
      xOff: 0,
      seed: Math.floor(rand() * 0xffffff),
    });
  }
  return cols;
}

function makeLayer(def: LayerDef, specs: GlyphSpec[], dpr: number, W: number, H: number, rand: () => number): Layer {
  const { atlas, tile, tileDev } = buildAtlas(def, specs, dpr);
  const { sprite, r } = buildGlow(def, dpr);
  const nRows = Math.max(1, Math.ceil(H / def.rowH));
  const nCols = Math.ceil((W + OVERSCAN * 2) / def.colW) + 1;
  return {
    def,
    atlas,
    tile,
    tileDev,
    sprite,
    glowR: r,
    nRows,
    cols: makeStreams(def, nCols, nRows, rand),
    offsetX: 0,
  };
}

export function createMatrixRain(canvas: HTMLCanvasElement): MatrixRain | null {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return null;

  const host = canvas.parentElement ?? canvas;
  const rand = mulberry32(0x51ed270b);
  let hasKana = kanaAvailable();
  let specs = glyphSpecs(hasKana);
  let nGlyphs = specs.length;

  let compact = typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;
  let dpr = 1;
  let W = 0;
  let H = 0;
  let reduced = false;
  let running = false;
  let raf = 0;
  let last = 0;
  let lastFrameAt = 0;
  let time = 0;
  let layerKey = "";
  let layers: Layer[] = [];

  let qualityCap = 0; // 0 = auto, 1 = force 1x DPR (slow device)
  let slowFrames = 0;
  let calm = false;
  let calmLevel = 0;
  let energy = 0;
  // "Surge" = the classic glitch: for a moment every glyph in a layer flashes
  // and the stream heads jump forward, then the field settles back.
  const surge = { active: false, t: 0, dur: 0.55, seed: 0 };
  let nextSurge = 5 + rand() * 7;
  let lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;
  let nextAutoRipple = 2.6;

  const pointer = { active: false, x: 0, y: 0 };
  const ripples: Ripple[] = [];

  /* ---- layout ------------------------------------------------------------ */

  const layout = () => {
    const nextW = Math.max(1, Math.round(host.clientWidth));
    const nextH = Math.max(1, Math.round(host.clientHeight));
    const nextDpr = Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 1.5, qualityCap || 99);
    const nextKey = `${compact ? "c" : "d"}:${nextDpr}`;
    if (nextW === W && nextH === H && nextKey === layerKey && layers.length) return;

    const prevW = W;
    const hadKey = layerKey !== "";
    const atlasChanged = nextKey !== layerKey;
    W = nextW;
    H = nextH;
    dpr = nextDpr;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const defs = compact ? COMPACT_LAYERS : DESKTOP_LAYERS;
    if (!hadKey || layers.length !== defs.length) {
      layers = defs.map((def) => makeLayer(def, specs, dpr, W, H, rand));
    } else {
      for (let i = 0; i < defs.length; i++) {
        const layer = layers[i];
        const def = defs[i];
        const defChanged = layer.def !== def;
        layer.def = def;
        layer.nRows = Math.max(1, Math.ceil(H / def.rowH));
        if (atlasChanged || defChanged) {
          const built = buildAtlas(def, specs, dpr);
          layer.atlas = built.atlas;
          layer.tile = built.tile;
          layer.tileDev = built.tileDev;
          const glow = buildGlow(def, dpr);
          layer.sprite = glow.sprite;
          layer.glowR = glow.r;
        }
        const nCols = Math.ceil((W + OVERSCAN * 2) / def.colW) + 1;
        if (defChanged || prevW !== W || layer.cols.length !== nCols) {
          layer.cols = makeStreams(def, nCols, layer.nRows, rand);
        }
      }
    }
    layerKey = nextKey;
  };

  /* ---- drawing ----------------------------------------------------------- */

  const render = (t: number, dt: number) => {
    if (!layers.length || W === 0) layout();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    const dim = 1 - calmLevel * 0.52;
    const bucketBase = t * 6.2;
    const shimmerT = t * 5.4;
    const surgeK = surge.active ? Math.sin(Math.min(1, surge.t / surge.dur) * Math.PI) : 0;

    const fieldHeat = (x: number, y: number): number => {
      let heat = 0;
      if (pointer.active) {
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < POINTER_R2) heat = 1 - Math.sqrt(d2) * POINTER_INV;
      }
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const dx = x - rp.x;
        const dy = y - rp.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const band = Math.abs(dist - rp.r);
        if (band < RING_W) {
          const h = (1 - band / RING_W) * rp.a;
          if (h > heat) heat = h;
        }
      }
      return heat;
    };

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const def = layer.def;
      const tile = layer.tile;
      const tileDev = layer.tileDev;
      const colW = def.colW;
      const rowH = def.rowH;
      const rows = layer.nRows;
      const cols = layer.cols;
      const atlas = layer.atlas;
      const sprite = layer.sprite;
      const glowR = layer.glowR;
      const xs0 = -OVERSCAN + layer.offsetX;

      /* -- streams -- */
      for (let c = 0; c < cols.length; c++) {
        const s = cols[c];
        if (!s.on || !s.active) continue;
        const baseX = xs0 + c * colW;

        let want = 0;
        if (pointer.active) {
          const dx = baseX + colW * 0.5 - pointer.x;
          const ad = Math.abs(dx);
          if (ad < 240) {
            const k = 1 - ad / 240;
            want = (dx >= 0 ? 1 : -1) * k * k * 34;
          }
        }
        if (dt > 0) s.xOff += (want - s.xOff) * Math.min(1, dt * 9);
        const cx = baseX + s.xOff;
        if (cx + tile < -20 || cx > W + 20) continue;

        const head = s.head;
        const len = s.len;
        const rStart = Math.max(0, Math.floor(head - len));
        const rEnd = Math.min(rows - 1, Math.floor(head + 0.999));
        if (rEnd < rStart) continue;
        const cxg = cx + colW * 0.5;
        const gx = cx + (colW - tile) * 0.5;

        for (let r = rStart; r <= rEnd; r++) {
          const d = head - r;
          if (d < -0.2 || d > len) continue;
          const prof = Math.pow(1 - clamp01(d / len), 1.75);
          let a = prof * def.alpha;
          if (a <= 0.008) continue;

          const cyg = (r + 0.5) * rowH;
          const heat = fieldHeat(cxg, cyg);
          let hot = d < 0.95;
          if (heat > 0.015) {
            a = Math.min(1, a + heat * def.alpha * 1.5);
            if (heat > 0.5) hot = true;
          }
          a *= dim;
          if (a <= 0.008) continue;

          const bucket = Math.floor(bucketBase + ((r * 7 + c * 13) % 8) * 0.125);
          const gi = hashInt(s.seed, r * 131 + c, bucket) % nGlyphs;
          const gy = cyg - tile * 0.5;

          if (hot) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = Math.min(1, a * 0.72);
            ctx.drawImage(sprite, cxg - glowR * 1.15, cyg - glowR * 1.15, glowR * 2.3, glowR * 2.3);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = Math.min(1, a * 1.2);
            ctx.drawImage(atlas, gi * tileDev, tileDev, tileDev, tileDev, gx, gy, tile, tile);
          } else {
            ctx.globalAlpha = a;
            ctx.drawImage(atlas, gi * tileDev, 0, tileDev, tileDev, gx, gy, tile, tile);
          }
        }
      }

      /* -- surge: a short classic "code storm" — glyphs snap to bright and
            the heads get a little longer, per layer staggered by 60 ms -- */
      if (surgeK > 0.02) {
        const sK = surgeK * surgeK;
        const st = Math.floor(t * 16 + layer.def.colW);
        for (let c = 0; c < cols.length; c++) {
          const s = cols[c];
          if (!s.on || !s.active) continue;
          const cxg = xs0 + c * colW + colW * 0.5 + s.xOff;
          if (cxg < -colW || cxg > W + colW) continue;
          const gx = cxg - tile * 0.5;
          for (let r = 0; r < rows; r++) {
            const gy = (r + 0.5) * rowH - tile * 0.5;
            if (gy < -tile || gy > H) continue;
            // sparse noise: only a fraction of cells flash at once
            const n = hashInt(s.seed ^ 0x9e37, r * 131 + c, st);
            if (n % 1000 > 150 * sK + 30) continue;
            const gi = (n >>> 12) % nGlyphs;
            ctx.globalAlpha = Math.min(1, def.alpha * (0.7 + sK * 1.15) * dim);
            ctx.drawImage(atlas, gi * tileDev, tileDev, tileDev, tileDev, gx, gy, tile, tile);
          }
        }
      }

      /* -- pointer field: wake the dormant glyphs around the cursor -- */
      if (pointer.active) {
        const R = 200;
        const c0 = Math.max(0, Math.floor((pointer.x - R - xs0) / colW));
        const c1 = Math.min(cols.length - 1, Math.floor((pointer.x + R - xs0) / colW));
        const r0 = Math.max(0, Math.floor((pointer.y - R) / rowH));
        const r1 = Math.min(rows - 1, Math.floor((pointer.y + R) / rowH));
        const R2 = R * R;
        for (let c = c0; c <= c1; c++) {
          const s = cols[c];
          const cxg = xs0 + c * colW + colW * 0.5 + s.xOff;
          const dx = cxg - pointer.x;
          const dx2 = dx * dx;
          if (dx2 > R2) continue;
          const gx = cxg - tile * 0.5;
          for (let r = r0; r <= r1; r++) {
            const cyg = (r + 0.5) * rowH;
            const dy = cyg - pointer.y;
            const d2 = dx2 + dy * dy;
            if (d2 > R2) continue;
            const h = 1 - Math.sqrt(d2) / R;
            if (h < 0.28) continue;
            const shimmer = 0.62 + 0.38 * Math.sin(shimmerT + c * 1.31 + r * 2.17);
            const a = h * h * def.alpha * 1.9 * shimmer * dim;
            if (a <= 0.015) continue;
            const bucket = Math.floor(t * 9 + ((c * 5 + r * 11) % 6) * 0.16);
            const gi = hashInt(0x5eed ^ (c * 7919), r * 97, bucket) % nGlyphs;
            const gy = cyg - tile * 0.5;
            if (h > 0.72) {
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha = Math.min(1, a * 0.5);
              ctx.drawImage(sprite, cxg - glowR, cyg - glowR, glowR * 2, glowR * 2);
              ctx.globalCompositeOperation = "source-over";
              ctx.globalAlpha = Math.min(1, a * 1.1);
              ctx.drawImage(atlas, gi * tileDev, tileDev, tileDev, tileDev, gx, gy, tile, tile);
            } else {
              ctx.globalAlpha = Math.min(1, a);
              ctx.drawImage(atlas, gi * tileDev, 0, tileDev, tileDev, gx, gy, tile, tile);
            }
          }
        }
      }

      /* -- ripple rings: a ring of lit glyphs expanding out from a touch -- */
      if (def.alpha >= 0.35) {
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          if (rp.a <= 0.03 || rp.r < 8) continue;
          const n = Math.max(10, Math.floor((Math.PI * 2 * rp.r) / (colW * 1.35)));
          const step = (Math.PI * 2) / n;
          for (let k = 0; k < n; k++) {
            const ang = k * step;
            const px = rp.x + Math.cos(ang) * rp.r;
            const py = rp.y + Math.sin(ang) * rp.r;
            const c = Math.floor((px - xs0) / colW);
            const r = Math.floor(py / rowH);
            if (c < 0 || c >= cols.length || r < 0 || r >= rows) continue;
            const cxg = xs0 + c * colW + colW * 0.5 + cols[c].xOff;
            const cyg = (r + 0.5) * rowH;
            const tw = 0.7 + 0.3 * Math.sin(shimmerT * 1.6 + k * 2.3 + rp.seed);
            const a = rp.a * def.alpha * 1.65 * tw * dim;
            if (a <= 0.02) continue;
            const bucket = Math.floor(t * 10 + (k % 5) * 0.2);
            const gi = hashInt(rp.seed + 11, r * 53 + c, bucket) % nGlyphs;
            const gx = cxg - tile * 0.5;
            const gy = cyg - tile * 0.5;
            if (rp.a > 0.55) {
              ctx.globalCompositeOperation = "lighter";
              ctx.globalAlpha = Math.min(1, a * 0.45);
              ctx.drawImage(sprite, cxg - glowR, cyg - glowR, glowR * 2, glowR * 2);
              ctx.globalCompositeOperation = "source-over";
              ctx.globalAlpha = Math.min(1, a);
              ctx.drawImage(atlas, gi * tileDev, tileDev, tileDev, tileDev, gx, gy, tile, tile);
            } else {
              ctx.globalAlpha = Math.min(1, a);
              ctx.drawImage(atlas, gi * tileDev, 0, tileDev, tileDev, gx, gy, tile, tile);
            }
          }
        }
      }
    }

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  };

  /* ---- simulation -------------------------------------------------------- */

  const spawnRipple = (x: number, y: number, strength: number) => {
    if (ripples.length >= 6) ripples.shift();
    ripples.push({
      x,
      y,
      age: 0,
      dur: 0.85 + strength * 0.35,
      maxR: 150 + strength * 420,
      strength,
      r: 0,
      a: strength,
      seed: Math.floor(rand() * 0xffffff),
    });
  };

  const beginSurge = () => {
    if (reduced) return;
    surge.active = true;
    surge.t = 0;
    surge.dur = 0.5 + rand() * 0.25;
    surge.seed = Math.floor(rand() * 0xffffff);
    // kick the field: a few heads jump and the colour energy briefly spikes
    energy = Math.min(1, energy + 0.55);
    for (const layer of layers) {
      for (const s of layer.cols) {
        if (s.on && s.active && rand() < 0.35) {
          s.speed *= 1.5 + rand() * 1.2;
        }
      }
    }
  };

  const update = (dt: number) => {
    const speedMul = 1 + energy * 0.95;
    energy = Math.max(0, energy - dt * 1.5);
    calmLevel += ((calm ? 1 : 0) - calmLevel) * Math.min(1, dt * 5.5);

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const def = layer.def;
      const rows = layer.nRows;

      let target = 0;
      if (pointer.active) {
        const nx = (pointer.x / Math.max(1, W) - 0.5) * 2;
        target = -nx * 16 * def.parallax;
      }
      layer.offsetX += (target - layer.offsetX) * Math.min(1, dt * 3.5);

      const cols = layer.cols;
      for (let c = 0; c < cols.length; c++) {
        const s = cols[c];
        if (!s.on) continue;
        if (!s.active) {
          s.wait -= dt;
          if (s.wait <= 0) {
            s.active = true;
            s.head = -rand() * 1.5;
            s.speed = def.speed[0] + rand() * (def.speed[1] - def.speed[0]);
            s.len = Math.max(4, Math.round(def.len[0] + rand() * (def.len[1] - def.len[0])));
            s.seed = Math.floor(rand() * 0xffffff);
          }
          continue;
        }
        s.head += s.speed * speedMul * dt;
        if (s.head - s.len > rows + 1) {
          s.active = false;
          s.wait = def.gap[0] + rand() * (def.gap[1] - def.gap[0]);
        }
      }
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.age += dt;
      const k = rp.age / rp.dur;
      if (k >= 1) {
        ripples.splice(i, 1);
        continue;
      }
      rp.r = rp.maxR * (1 - Math.pow(1 - k, 2.4));
      rp.a = rp.strength * Math.pow(1 - k, 1.5);
    }

    if (surge.active) {
      surge.t += dt;
      if (surge.t > surge.dur) {
        surge.active = false;
        surge.t = 0;
      }
    } else {
      nextSurge -= dt;
      if (nextSurge <= 0) {
        nextSurge = 6.5 + rand() * 7;
        beginSurge();
      }
    }

    nextAutoRipple -= dt;
    if (nextAutoRipple <= 0) {
      nextAutoRipple = 4.5 + rand() * 5.5;
      if (ripples.length < 3) spawnRipple(W * (0.15 + rand() * 0.7), H * (0.12 + rand() * 0.55), 0.5);
    }
  };

  /* ---- loop -------------------------------------------------------------- */

  const frame = (now: number) => {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (compact && now - lastFrameAt < 31) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastFrameAt = now;
    if (dt > 0.042) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    // Sustained slowness (e.g. a low-power laptop / software canvas): drop the
    // backing store to 1x once. One-way, so it never oscillates.
    if (slowFrames > 70 && qualityCap === 0) {
      qualityCap = 1;
      slowFrames = 0;
      layout();
    }
    time += dt;
    update(dt);
    render(time, dt);
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (reduced) return;
    if (!layers.length || W === 0) layout();
    if (!running) {
      running = true;
      last = performance.now();
      lastFrameAt = last - 40;
      render(time, 0);
    }
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const stop = () => {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const renderStill = () => {
    if (!layers.length || W === 0) layout();
    render(time, 0);
  };

  const resize = () => {
    layout();
    if (!running) render(time, 0);
  };

  // The atlas is rasterised the first time the engine lays out, which may be
  // before the hand-subset mono face has decoded; rebuild the atlases once the
  // document's fonts are ready so the glyphs never stay in the fallback face.
  const refreshFonts = () => {
    const nowKana = kanaAvailable();
    if (nowKana && !hasKana) {
      hasKana = true;
      specs = glyphSpecs(true);
      nGlyphs = specs.length;
    }
    const defs = compact ? COMPACT_LAYERS : DESKTOP_LAYERS;
    for (let i = 0; i < layers.length && i < defs.length; i++) {
      const layer = layers[i];
      const built = buildAtlas(defs[i], specs, dpr);
      layer.atlas = built.atlas;
      layer.tile = built.tile;
      layer.tileDev = built.tileDev;
    }
    if (!running) render(time, 0);
  };

  /** Fetch the kana subset once, register it, and rebuild the atlas. Never
   *  rejects: if the file is missing the rain simply stays on digits/symbols. */
  const loadKana = async () => {
    if (hasKana || typeof FontFace === "undefined" || !document.fonts) return;
    try {
      const face = new FontFace(KANA_FAMILY, `url(${KANA_FONT_URL})`, { weight: "500", style: "normal" });
      await face.load();
      document.fonts.add(face);
      refreshFonts();
      if (!running) render(time, 0);
    } catch {
      /* no kana — digits + symbols only */
    }
  };

  /* ---- events ------------------------------------------------------------ */

  const onScroll = () => {
    const y = window.scrollY;
    const d = Math.abs(y - lastScrollY);
    lastScrollY = y;
    if (d > 0) energy = Math.min(1, energy + d * 0.0025);
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  layout();
  render(time, 0);

  return {
    resize,
    start,
    stop,
    renderStill,
    setReducedMotion: (v: boolean) => {
      reduced = v;
      if (v) stop();
    },
    setCompact: (v: boolean) => {
      if (compact === v) return;
      compact = v;
      layout();
      if (!running) render(time, 0);
    },
    setCalm: (v: boolean) => {
      calm = v;
    },
    refreshFonts,
    loadKana,
    setPointer: (x: number, y: number) => {
      pointer.active = true;
      pointer.x = x;
      pointer.y = y;
    },
    clearPointer: () => {
      pointer.active = false;
    },
    ripple: (x: number, y: number, strength = 0.8) => {
      if (reduced) return;
      spawnRipple(x, y, strength);
    },
    surge: beginSurge,
    destroy: () => {
      stop();
      window.removeEventListener("scroll", onScroll);
      ripples.length = 0;
      layers = [];
    },
  };
}
