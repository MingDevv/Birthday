import { gauss } from './rng.js';
import { PALETTE } from '../theme.js';

/** Shape = { positions, colors, sizes, tags }  — tags: 0 plain, 1 ribbon, 2 flame. */
export const TAG = { PLAIN: 0, RIBBON: 1, FLAME: 2 };
export const CAKE_WICK_TOP = 0.3;

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const DUST = PALETTE.dust.map(hex);
const WARM = PALETTE.warm.map(hex);
const WHITE = hex('#fff4fa');
const PINK = hex('#ff9ccf');
const LAV = hex('#c9b6ff');

function alloc(n) {
  return { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
}
function put(s, i, x, y, z, c, size = 1, tag = 0) {
  s.positions[i * 3] = x; s.positions[i * 3 + 1] = y; s.positions[i * 3 + 2] = z;
  s.colors[i * 3] = c[0]; s.colors[i * 3 + 1] = c[1]; s.colors[i * 3 + 2] = c[2];
  s.sizes[i] = size; s.tags[i] = tag;
}
const pick = (rng, arr) => arr[(rng() * arr.length) | 0];
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scaleC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function normalizeTo(s, n, limit) {
  let m = 0;
  for (let i = 0; i < n; i++) m = Math.max(m, Math.hypot(s.positions[i * 3], s.positions[i * 3 + 1], s.positions[i * 3 + 2]));
  if (m > limit) { const k = limit / m; for (let i = 0; i < n * 3; i++) s.positions[i] *= k; }
  return s;
}

/** Uniform ball. */
export function scatter(n, rng, radius = 1) {
  const s = alloc(n);
  for (let i = 0; i < n; i++) {
    const r = radius * Math.cbrt(rng());
    const th = rng() * Math.PI * 2; const ph = Math.acos(2 * rng() - 1);
    put(s, i, r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th), pick(rng, DUST), 0.5 + rng() * 1.2);
  }
  return s;
}

/** Gift box made of light; lid 0 closed → 1 open; ribbon points tagged RIBBON. */
export function giftBox(n, rng, { lid = 0 } = {}) {
  const s = alloc(n);
  const H = 0.48; const yb = -0.75; const yt = 0.15; const lidH = 0.14; const lidW = 0.53;
  const hinge = [0, yt, -lidW];
  const ang = -lid * 1.65;
  const ca = Math.cos(ang); const sa = Math.sin(ang);
  const lidPoint = (x, y, z) => {
    // rotate around hinge axis (x) and lift
    const dy = y - hinge[1]; const dz = z - hinge[2];
    return [x, hinge[1] + dy * ca - dz * sa + lid * 0.08, hinge[2] + dy * sa + dz * ca];
  };
  for (let i = 0; i < n; i++) {
    const u = rng();
    if (u < 0.15) { // ribbon bands + bow
      const v = rng();
      let x; let y; let z; let onLid = false;
      if (v < 0.75) {
        const band = rng() < 0.5; const w = (rng() - 0.5) * 0.12; const t = rng() * 4;
        // walk around the box: two sides + top
        const side = Math.floor(t); const f = t - side;
        const a = band ? [w, 0] : [0, w];
        if (side === 0) { x = band ? w : -H - 0.01; z = band ? -H - 0.01 : w; y = yb + f * (yt - yb); }
        else if (side === 1) { x = band ? w : H + 0.01; z = band ? H + 0.01 : w; y = yb + f * (yt - yb); }
        else { onLid = true; const g = (f - 0.5) * 2 * lidW; x = band ? a[0] : g; z = band ? g : a[1]; y = yt + lidH + 0.01; }
      } else { // bow loops
        onLid = true;
        const loop = rng() < 0.5 ? -1 : 1; const th = rng() * Math.PI * 2;
        x = loop * (0.16 + 0.14 * Math.cos(th)); y = yt + lidH + 0.12 + 0.1 * Math.sin(th); z = 0.03 * gauss(rng);
      }
      const p = onLid ? lidPoint(x, y, z) : [x, y, z];
      put(s, i, p[0], p[1], p[2], mixc(PINK, WHITE, rng() * 0.25), 1.1 + rng() * 0.6, 1);
    } else if (u < 0.35) { // glowing edges
      const isLid = rng() < 0.35;
      const w = isLid ? lidW : H; const y0 = isLid ? yt : yb; const y1 = isLid ? yt + lidH : yt;
      const e = (rng() * 12) | 0; const t = rng() * 2 - 1;
      let x; let y; let z;
      if (e < 4) { x = (e & 1 ? 1 : -1) * w; z = (e & 2 ? 1 : -1) * w; y = y0 + (t + 1) / 2 * (y1 - y0); }
      else if (e < 8) { y = e & 1 ? y1 : y0; z = (e & 2 ? 1 : -1) * w; x = t * w; }
      else { y = e & 1 ? y1 : y0; x = (e & 2 ? 1 : -1) * w; z = t * w; }
      const p = isLid ? lidPoint(x, y, z) : [x, y, z];
      put(s, i, p[0], p[1], p[2], mixc(WHITE, LAV, rng() * 0.4), 1 + rng() * 0.7);
    } else { // faces
      const isLid = rng() < 0.25;
      const w = isLid ? lidW : H; const y0 = isLid ? yt : yb; const y1 = isLid ? yt + lidH : yt;
      const f = (rng() * (isLid ? 5 : 5)) | 0; const a = rng() * 2 - 1; const b = rng();
      let x; let y; let z;
      if (f === 0) { x = -w; z = a * w; y = y0 + b * (y1 - y0); }
      else if (f === 1) { x = w; z = a * w; y = y0 + b * (y1 - y0); }
      else if (f === 2) { z = -w; x = a * w; y = y0 + b * (y1 - y0); }
      else if (f === 3) { z = w; x = a * w; y = y0 + b * (y1 - y0); }
      else { y = isLid ? y1 : y0; x = a * w; z = (b * 2 - 1) * w; }
      const p = isLid ? lidPoint(x, y, z) : [x, y, z];
      put(s, i, p[0], p[1], p[2], scaleC(pick(rng, DUST), 0.55 + rng() * 0.35), 0.5 + rng() * 0.6);
    }
  }
  return normalizeTo(s, n, 1.2);
}

/** Stargate ring of radius 1 with sparks inside. */
export function gateRing(n, rng) {
  const s = alloc(n);
  for (let i = 0; i < n; i++) {
    const th = rng() * Math.PI * 2;
    if (rng() < 0.82) {
      const r = 1 + gauss(rng) * 0.035; const z = gauss(rng) * 0.03;
      const hue = (Math.sin(th * 2) + 1) / 2;
      put(s, i, r * Math.cos(th), r * Math.sin(th), z, mixc(mixc(LAV, PINK, hue), WHITE, rng() * 0.3), 0.8 + rng());
    } else {
      const r = Math.sqrt(rng()) * 0.95;
      put(s, i, r * Math.cos(th), r * Math.sin(th), gauss(rng) * 0.05, scaleC(pick(rng, DUST), 0.5), 0.4 + rng() * 0.5);
    }
  }
  return s;
}

/** Pastel 3-arm spiral galaxy in the xz plane, radius up to ~6.2, warm core. */
// Vivid galaxy palette: gold core → hot pink → violet → electric blue at the rim.
const G_CORE = ['#fff1d6', '#ffd59a', '#ffb7c8'].map(hex);
const G_RAMP = ['#ff4fb8', '#ff5fd0', '#c94dff', '#9a5bff', '#6b6bff', '#4fa8ff'].map(hex);
const G_KNOT = ['#ff8fd2', '#ffd1ec', '#9fd8ff'].map(hex);
function rampAt(k) {
  const x = Math.min(0.999, Math.max(0, k)) * (G_RAMP.length - 1);
  const i = Math.floor(x);
  return mixc(G_RAMP[i], G_RAMP[i + 1], x - i);
}

export function galaxy(n, rng) {
  const s = alloc(n);
  const R = 6.2;
  for (let i = 0; i < n; i++) {
    const u = rng();
    if (u < 0.12) { // bulge
      const r = Math.min(1.1, 0.05 + Math.abs(gauss(rng)) * 0.5);
      const th = rng() * Math.PI * 2; const ph = Math.acos(2 * rng() - 1);
      put(s, i, r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.55, r * Math.sin(ph) * Math.sin(th),
        scaleC(mixc(pick(rng, G_CORE), G_RAMP[0], Math.min(1, r * 0.8) * rng()), 0.7 + 0.3 * Math.min(1, r * 1.5)), 0.5 + rng() * 0.9);
      continue;
    }
    const arm = (rng() * 3) | 0;
    const r = 0.6 + Math.pow(rng(), 0.85) * (R - 0.8);
    const spread = gauss(rng) * (0.18 + 0.05 * r) / Math.max(r, 0.8);
    const th = arm * (Math.PI * 2 / 3) + r * 1.05 + spread * 2.2;
    const yy = gauss(rng) * (0.14 * (1 - r / (R + 1)) + 0.03);
    const x = r * Math.cos(th); const z = r * Math.sin(th);
    const v = rng();
    let col; let size = 0.5 + rng() * 1.1;
    const k = Math.min(1, r / R);
    if (v < 0.035) { col = mixc(pick(rng, G_KNOT), WHITE, rng() * 0.35); size = 1.6 + rng() * 1.6; }   // star-forming knots
    else if (v < 0.13) { col = scaleC(rampAt(k), 0.12); size = 1.2 + rng(); }                         // dark dust lanes
    else {
      // inner arms still warm from the core, then the vivid ramp; small jitter keeps it from banding
      const base = rampAt(k * 1.05 + (rng() - 0.5) * 0.18);
      col = mixc(mixc(pick(rng, G_CORE), base, Math.min(1, k * 3.2)), WHITE, Math.pow(rng(), 3) * 0.3);
    }
    put(s, i, x, yy, z, col, size);
  }
  return s;
}

/** Points along polylines in [-1,1]^2 (by arc length). */
export function drawing(polylines, n, rng, { jitter = 0.01 } = {}) {
  const s = alloc(n);
  const segs = []; let total = 0;
  for (const line of polylines) {
    for (let k = 1; k < line.length; k++) {
      const [x0, y0] = line[k - 1]; const [x1, y1] = line[k];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (len > 0) { segs.push({ x0, y0, x1, y1, start: total, len }); total += len; }
    }
  }
  for (let i = 0; i < n; i++) {
    let x = 0; let y = 0;
    if (segs.length) {
      const d = rng() * total;
      let lo = 0; let hi = segs.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (segs[mid].start <= d) lo = mid; else hi = mid - 1; }
      const g = segs[lo]; const f = (d - g.start) / g.len;
      x = g.x0 + (g.x1 - g.x0) * f + gauss(rng) * jitter;
      y = g.y0 + (g.y1 - g.y0) * f + gauss(rng) * jitter;
    }
    put(s, i, x, y, (rng() - 0.5) * 0.1, mixc(WHITE, PINK, rng() * 0.45), 0.7 + rng() * 0.9);
  }
  return s;
}

/** New star: glowing core + tilted ring; optional ring text (xy pairs, long side in [-1,1]) stands on the ring front. */
export function starWithRing(n, rng, ringText = null, { coreShare = 0.4 } = {}) {
  const s = alloc(n);
  const tilt = 0.32; const ct = Math.cos(tilt); const st = Math.sin(tilt);
  const textCount = ringText ? ringText.length / 2 : 0;
  for (let i = 0; i < n; i++) {
    let u = rng();
    if (u < coreShare) {
      const r = Math.min(0.42, Math.abs(gauss(rng)) * 0.16);
      const th = rng() * Math.PI * 2; const ph = Math.acos(2 * rng() - 1);
      put(s, i, r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th),
        mixc(mixc(WARM[0], PINK, r / 0.42), WHITE, Math.max(0, 0.6 - r * 2)), 0.8 + rng() * 1.6);
      continue;
    }
    let x; let y; let z; let col; let size;
    u = 0.4 + ((u - coreShare) / (1 - coreShare)) * 0.6;
    if (textCount && u < 0.75) {
      const k = ((rng() * textCount) | 0) * 2;
      const tx = ringText[k]; const ty = ringText[k + 1];
      const R = 1.0; const a = Math.PI / 2 - tx * 0.95;
      x = R * Math.cos(a); z = R * Math.sin(a); y = ty * 0.95 * R;
      col = mixc(WHITE, PINK, rng() * 0.3); size = 0.7 + rng() * 0.5;
    } else {
      const R = 0.7 + rng() * 0.38; const a = rng() * Math.PI * 2;
      x = R * Math.cos(a); z = R * Math.sin(a); y = gauss(rng) * 0.012;
      col = scaleC(mixc(LAV, PINK, rng()), 0.6 + rng() * 0.4); size = 0.5 + rng() * 0.8;
    }
    // tilt around x
    put(s, i, x, y * ct - z * st, y * st + z * ct, col, size);
  }
  return normalizeTo(s, n, 1.2);
}

/** Candle positions on the top tier. */
export function candlePositions(count = 16) {
  return Array.from({ length: count }, (_, k) => {
    const a = (k / count) * Math.PI * 2;
    return [Math.cos(a) * 0.31, Math.sin(a) * 0.31];
  });
}

/** Three-tier cake with candles; flames only for lit candles (tag FLAME).
 *  Every point draws the same 8 randoms regardless of `lit`, so re-lighting/extinguishing only moves flame points. */
export function cake(n, rng, { candles = 16, lit = Array(candles).fill(true) } = {}) {
  const s = alloc(n);
  const tiers = [{ r: 0.8, y0: -0.9, y1: -0.55 }, { r: 0.6, y0: -0.55, y1: -0.25 }, { r: 0.42, y0: -0.25, y1: 0 }];
  const cp = candlePositions(candles);
  const r = new Float64Array(8);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 8; k++) r[k] = rng();
    const u = r[0];
    if (u < 0.08) { // flames, bound to one candle
      const ci = Math.min(candles - 1, (r[1] * candles) | 0);
      const [cx, cz] = cp[ci];
      if (!lit[ci]) { put(s, i, cx, CAKE_WICK_TOP, cz, scaleC(WARM[1], 0.25), 0.15, 2); continue; }
      const h = Math.pow(r[2], 0.7); const w = 0.035 * Math.sin(Math.PI * Math.min(1, h * 1.1 + 0.05));
      const a = r[3] * Math.PI * 2;
      put(s, i, cx + Math.cos(a) * w * r[4], CAKE_WICK_TOP + 0.005 + h * 0.17, cz + Math.sin(a) * w * r[4],
        mixc(WHITE, WARM[1], h), 1.1 + (1 - h) * 1.2, 2);
    } else if (u < 0.2) { // candles
      const [cx, cz] = cp[Math.min(candles - 1, (r[1] * candles) | 0)];
      const yy = r[2] * (CAKE_WICK_TOP - 0.02);
      const a = r[3] * Math.PI * 2;
      const stripe = Math.sin(yy * 60) > 0;
      put(s, i, cx + Math.cos(a) * 0.014, yy, cz + Math.sin(a) * 0.014, stripe ? LAV : WHITE, 0.6 + r[4] * 0.4);
    } else if (u < 0.3) { // frosting drips + rims
      const t = tiers[(r[1] * 3) | 0]; const a = r[2] * Math.PI * 2;
      const drip = Math.max(0, Math.sin(a * 9 + t.r * 7)) * 0.1 * r[3];
      put(s, i, Math.cos(a) * (t.r + 0.01), t.y1 - drip, Math.sin(a) * (t.r + 0.01), mixc(PINK, WHITE, r[4] * 0.4), 0.9 + r[5] * 0.6);
    } else if (u < 0.36) { // sprinkles on top surfaces
      const t = tiers[(r[1] * 3) | 0]; const a = r[2] * Math.PI * 2; const rr = Math.sqrt(r[3]) * t.r;
      put(s, i, Math.cos(a) * rr, t.y1 + 0.005, Math.sin(a) * rr, DUST[(r[4] * DUST.length) | 0], 1 + r[5] * 0.8);
    } else { // tier sides & tops
      const t = tiers[r[1] < 0.45 ? 0 : r[2] < 0.6 ? 1 : 2]; const a = r[3] * Math.PI * 2;
      if (r[4] < 0.75) put(s, i, Math.cos(a) * t.r, t.y0 + r[5] * (t.y1 - t.y0), Math.sin(a) * t.r, scaleC(mixc(LAV, WARM[0], r[6] * 0.5), 0.55 + r[7] * 0.3), 0.5 + r[5] * 0.5);
      else { const rr = Math.sqrt(r[5]) * t.r; put(s, i, Math.cos(a) * rr, t.y1, Math.sin(a) * rr, scaleC(WHITE, 0.6), 0.5 + r[6] * 0.4); }
    }
  }
  return s;
}
