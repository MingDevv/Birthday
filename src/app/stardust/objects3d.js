import { gauss } from './rng.js';

/*
 * 3D memory sculptures made of stardust. Every builder is pure: (n, rng, opts) → shape
 * { positions, colors, sizes, tags }, centred on the origin and fitting a radius of ~1.2.
 * Text pieces ("555", "π", "16") come in as 2D points from textPoints.pointsFromAlphaMask.
 */

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const C = {
  white: hex('#fff4fa'), pig: hex('#ffa6cf'), pigDeep: hex('#ff7fbf'), blush: hex('#ff4f9a'),
  lav: hex('#c9a4ff'), violet: hex('#9a5bff'), silver: hex('#e7e2ff'), pink: hex('#ff8fd2'),
  gold: hex('#ffd59a'), warm: hex('#ffe2b8'), blue: hex('#6fb8ff'), mint: hex('#9ff0d8')
};
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scaleC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function alloc(n) {
  return { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
}

/** Writes points; `part(count, emit)` hands out exact shares so every slot is filled. */
function builder(n) {
  const s = alloc(n);
  let i = 0;
  const emit = (x, y, z, c, size = 1) => {
    if (i >= n) return;
    s.positions[i * 3] = x; s.positions[i * 3 + 1] = y; s.positions[i * 3 + 2] = z;
    s.colors[i * 3] = c[0]; s.colors[i * 3 + 1] = c[1]; s.colors[i * 3 + 2] = c[2];
    s.sizes[i] = size; i++;
  };
  return {
    s, emit,
    part(share, fn) { const end = Math.min(n, i + Math.floor(n * share)); while (i < end) fn(); },
    rest(fn) { while (i < n) fn(); }
  };
}

const unit = (rng) => {
  const th = rng() * Math.PI * 2; const z = rng() * 2 - 1; const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(th), z, r * Math.sin(th)];
};

/** Point on an ellipsoid surface (cx,cy,cz, rx,ry,rz). */
const ellipsoid = (rng, cx, cy, cz, rx, ry, rz) => { const [x, y, z] = unit(rng); return [cx + x * rx, cy + y * ry, cz + z * rz]; };

/** Front-surface z of an ellipsoid at (x, y), for decals painted on it. */
const frontZ = (x, y, rx, ry, rz) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2));

/** Sparkle dust shell around the sculpture. */
function sparkle(b, rng, r = 1.25, cols = [C.white, C.pink, C.lav, C.gold]) {
  const [x, y, z] = unit(rng); const k = r * (0.8 + rng() * 0.6);
  const c = cols[(rng() * cols.length) | 0];
  b.emit(x * k, y * k, z * k, scaleC(c, 0.5 + rng() * 0.5), 0.5 + Math.pow(rng(), 4) * 2.2);
}

/** 2D text points → 3D extruded letters (front face brightest). */
function textPoint(b, rng, pts, { scale = 1, cx = 0, cy = 0, cz = 0, depth = 0.12, colTop, colBottom, size = 1 }) {
  const m = pts.length / 2;
  if (!m) { sparkle(b, rng); return; }
  const k = ((rng() * m) | 0) * 2;
  const x = pts[k] * scale; const y = pts[k + 1] * scale;
  const face = rng();
  const z = face < 0.55 ? depth : face < 0.8 ? -depth : (rng() * 2 - 1) * depth;
  const t = Math.min(1, Math.max(0, 0.5 - y / (scale * 0.9)));
  const c = mixc(colTop, colBottom, t);
  b.emit(cx + x, cy + y, cz + z, face < 0.55 ? c : scaleC(c, 0.65), size * (0.7 + rng() * 0.6));
}

/** 1 — smiling pig head (closed happy eyes, blush, snout with nostrils). */
export function pigHead(n, rng) {
  const b = builder(n);
  const RX = 0.9; const RY = 0.8; const RZ = 0.78;
  b.part(0.5, () => {
    const [x, y, z] = ellipsoid(rng, 0, 0, 0, RX, RY, RZ);
    b.emit(x, y, z, mixc(C.pig, C.white, rng() * 0.18), 0.6 + rng() * 0.6);
  });
  // snout: short cylinder sticking out of the face, nostrils left empty
  const SY = -0.16; const SZ = frontZ(0, SY, RX, RY, RZ) - 0.04;
  b.part(0.14, () => {
    const a = rng() * Math.PI * 2;
    if (rng() < 0.55) {
      const r = Math.sqrt(rng());
      const x = Math.cos(a) * r * 0.32; const y = SY + Math.sin(a) * r * 0.23;
      const nos = (dx) => ((x - dx) / 0.06) ** 2 + ((y - SY) / 0.085) ** 2 < 1;
      const hole = nos(-0.11) || nos(0.11);
      b.emit(x, y, SZ + 0.2, hole ? scaleC(C.violet, 0.12) : mixc(C.pigDeep, C.white, rng() * 0.15), 0.7 + rng() * 0.5);
    } else {
      const h = rng() * 0.2;
      b.emit(Math.cos(a) * 0.32, SY + Math.sin(a) * 0.23, SZ + h, mixc(C.pigDeep, C.pig, rng()), 0.6 + rng() * 0.4);
    }
  });
  // ears: flat triangles that flop forward, pinker inside
  b.part(0.1, () => {
    const side = rng() < 0.5 ? -1 : 1;
    let u = rng(); let v = rng(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const A = [side * 0.3, 0.7, 0.36]; const B = [side * 0.68, 0.5, 0.36]; const T = [side * 0.86, 0.74, 0.78];
    const x = A[0] + (B[0] - A[0]) * u + (T[0] - A[0]) * v;
    const y = A[1] + (B[1] - A[1]) * u + (T[1] - A[1]) * v;
    const z = A[2] + (B[2] - A[2]) * u + (T[2] - A[2]) * v + gauss(rng) * 0.015;
    const inner = u > 0.18 && v > 0.12 && u + v < 0.78;
    b.emit(x, y, z, inner ? C.blush : mixc(C.pig, C.white, rng() * 0.2), inner ? 0.8 + rng() * 0.4 : 0.6 + rng() * 0.4);
  });
  // happy closed eyes ^ ^
  b.part(0.06, () => {
    const side = rng() < 0.5 ? -1 : 1; const a = 0.25 + rng() * (Math.PI - 0.5);
    const x = side * 0.34 + Math.cos(a) * 0.13; const y = 0.2 + Math.sin(a) * 0.09;
    b.emit(x, y, frontZ(x, y, RX, RY, RZ) + 0.02, C.white, 1.1 + rng() * 0.5);
  });
  // blush
  b.part(0.06, () => {
    const side = rng() < 0.5 ? -1 : 1; const r = Math.sqrt(rng()); const a = rng() * Math.PI * 2;
    const x = side * 0.58 + Math.cos(a) * r * 0.13; const y = -0.1 + Math.sin(a) * r * 0.08;
    b.emit(x, y, frontZ(x, y, RX, RY, RZ) + 0.02, C.blush, 0.9 + rng() * 0.5);
  });
  // smile under the snout
  b.part(0.04, () => {
    const a = Math.PI + 0.35 + rng() * (Math.PI - 0.7);
    const x = Math.cos(a) * 0.2; const y = -0.42 + Math.sin(a) * 0.08 + 0.08;
    b.emit(x, y, frontZ(x, y, RX, RY, RZ) + 0.02, C.white, 1 + rng() * 0.4);
  });
  b.rest(() => sparkle(b, rng, 1.25, [C.pink, C.white, C.gold]));
  return b.s;
}

/** 2 — microphone with sound waves and a bouncy 3D "555". */
export function micLaugh(n, rng, { text = new Float32Array(0) } = {}) {
  const b = builder(n);
  const tilt = -0.32; const ct = Math.cos(tilt); const st = Math.sin(tilt);
  const ox = -0.42; const oy = -0.15;
  const rot = (x, y, z) => [ox + x * ct - y * st, oy + x * st + y * ct, z];
  // mesh head: points gathered on latitude/longitude lines
  b.part(0.22, () => {
    const r = 0.36; let th = rng() * Math.PI * 2; let ph = Math.acos(rng() * 2 - 1);
    if (rng() < 0.7) { if (rng() < 0.5) th = Math.round(th / (Math.PI / 6)) * (Math.PI / 6); else ph = Math.round(ph / (Math.PI / 7)) * (Math.PI / 7); }
    const p = rot(r * Math.sin(ph) * Math.cos(th), 0.55 + r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th));
    b.emit(...p, mixc(C.silver, C.lav, rng() * 0.4), 0.6 + rng() * 0.5);
  });
  b.part(0.05, () => {
    const a = rng() * Math.PI * 2;
    b.emit(...rot(Math.cos(a) * 0.3, 0.27 + gauss(rng) * 0.015, Math.sin(a) * 0.3), C.gold, 0.8 + rng() * 0.5);
  });
  b.part(0.18, () => {
    const t = rng(); const a = rng() * Math.PI * 2; const r = 0.17 - t * 0.07;
    const y = 0.22 - t * 1.05;
    const btn = t > 0.25 && t < 0.32 && Math.cos(a) > 0.6;
    b.emit(...rot(Math.cos(a) * r, y, Math.sin(a) * r), btn ? C.white : mixc(C.pink, C.violet, t * 0.6), 0.6 + rng() * 0.5);
  });
  // sound waves ) ) )
  b.part(0.08, () => {
    const k = (rng() * 3) | 0; const R = 0.5 + k * 0.17; const a = -0.6 + rng() * 1.2;
    b.emit(...rot(Math.cos(a) * R, 0.55 + Math.sin(a) * R, gauss(rng) * 0.02), mixc(C.mint, C.blue, k / 2), 0.9 + rng() * 0.4);
  });
  b.part(0.4, () => textPoint(b, rng, text, { scale: 0.62, cx: 0.48, cy: 0.62, cz: 0.1, depth: 0.1, colTop: C.gold, colBottom: C.pink, size: 1.05 }));
  b.rest(() => sparkle(b, rng, 1.3, [C.gold, C.pink, C.white]));
  return b.s;
}

/** 3 — school building with a trail of footprints walking away. */
export function schoolWalkAway(n, rng) {
  const b = builder(n);
  const W = 0.62; const D = 0.3; const Y0 = -0.35; const Y1 = 0.25; const X0 = -0.3;
  const box = (x, y, z) => [X0 + x, y, z - 0.25];
  b.part(0.14, () => { // glowing edges
    const e = (rng() * 12) | 0; const t = rng() * 2 - 1; let x; let y; let z;
    if (e < 4) { x = (e & 1 ? 1 : -1) * W; z = (e & 2 ? 1 : -1) * D; y = Y0 + (t + 1) / 2 * (Y1 - Y0); }
    else if (e < 8) { y = e & 1 ? Y1 : Y0; z = (e & 2 ? 1 : -1) * D; x = t * W; }
    else { y = e & 1 ? Y1 : Y0; x = (e & 2 ? 1 : -1) * W; z = t * D; }
    b.emit(...box(x, y, z), mixc(C.white, C.lav, rng() * 0.4), 0.8 + rng() * 0.5);
  });
  b.part(0.2, () => { // walls with warm windows and a door
    const f = rng(); let x; let y; let z; let lit = false;
    y = Y0 + rng() * (Y1 - Y0);
    if (f < 0.55) {
      x = (rng() * 2 - 1) * W; z = D;
      const wx = ((x + W) / (2 * W)) * 4; const wy = (y - Y0) / (Y1 - Y0);
      const inWin = Math.abs((wx % 1) - 0.5) < 0.26 && ((wy > 0.55 && wy < 0.85) || (wy > 0.18 && wy < 0.42));
      const door = Math.abs(x) < 0.09 && wy < 0.42;
      lit = inWin && !door;
      if (door) { b.emit(...box(x, y, z + 0.005), C.pink, 0.9); return; }
    } else if (f < 0.8) { x = (rng() < 0.5 ? -1 : 1) * W; z = (rng() * 2 - 1) * D; }
    else { x = (rng() * 2 - 1) * W; z = -D; }
    b.emit(...box(x, y, z + (lit ? 0.005 : 0)), lit ? C.warm : scaleC(C.lav, 0.45 + rng() * 0.2), lit ? 1.1 : 0.6 + rng() * 0.3);
  });
  b.part(0.12, () => { // pitched roof
    const s = rng() < 0.5 ? -1 : 1; const t = rng(); const x = (rng() * 2 - 1) * (W + 0.06);
    const y = Y1 + t * 0.26; const z = s * (D + 0.06) * (1 - t);
    b.emit(...box(x, y, z), mixc(C.violet, C.pink, rng() * 0.5), 0.6 + rng() * 0.4);
  });
  b.part(0.05, () => { // flag pole + flag
    if (rng() < 0.45) b.emit(...box(0, Y1 + 0.26 + rng() * 0.42, 0), C.white, 0.6);
    else { const u = rng(); const v = rng(); b.emit(...box(u * 0.26, Y1 + 0.5 + v * 0.16 + Math.sin(u * 7) * 0.025, 0), mixc(C.pink, C.blush, v), 0.8); }
  });
  b.part(0.08, () => { // ground
    const r = Math.sqrt(rng()) * 1.25; const a = rng() * Math.PI * 2;
    b.emit(Math.cos(a) * r, Y0 - 0.01, Math.sin(a) * r * 0.75, scaleC(C.violet, 0.22 + rng() * 0.15), 0.5 + rng() * 0.4);
  });
  // footprints: from the door out to the front-right, getting bigger as they come closer
  const STEPS = [[-0.2, 0.16], [0.02, 0.4], [0.24, 0.62], [0.48, 0.82], [0.74, 1.0]];
  b.part(0.3, () => {
    const k = (rng() * STEPS.length) | 0; const [sx, sz] = STEPS[k];
    const side = k % 2 ? 1 : -1; const sc = 0.75 + k * 0.08;
    const dir = Math.atan2(0.2, 0.25);
    let lx; let lz;
    if (rng() < 0.7) { const r = Math.sqrt(rng()); const a = rng() * Math.PI * 2; lx = Math.cos(a) * r * 0.045; lz = Math.sin(a) * r * 0.085; }
    else { const toe = (rng() * 4) | 0; const r = Math.sqrt(rng()) * 0.02; const a = rng() * Math.PI * 2; lx = -0.045 + toe * 0.03 + Math.cos(a) * r; lz = 0.11 + Math.sin(a) * r - Math.abs(toe - 1.5) * 0.012; }
    lx *= sc * 1.7; lz *= sc * 1.7;
    const cx = sx + side * 0.08; const ca = Math.cos(dir); const sa = Math.sin(dir);
    b.emit(X0 + cx + lx * ca + lz * sa, Y0 + 0.01, -0.25 + D + sz - lx * sa + lz * ca, mixc(C.pink, C.white, rng() * 0.25), 0.9 + rng() * 0.4);
  });
  b.rest(() => sparkle(b, rng, 1.3, [C.lav, C.pink, C.white]));
  return b.s;
}

/** 4 — favourite things: a purple pillow, a tiny ghost and a 3D π. */
export function cozyFavorites(n, rng, { text = new Float32Array(0) } = {}) {
  const b = builder(n);
  b.part(0.36, () => { // puffy pillow
    const x = rng() * 2 - 1; const z = rng() * 2 - 1;
    const puff = Math.sqrt(Math.max(0, (1 - x ** 6) * (1 - z ** 6)));
    const top = rng() < 0.5 ? 1 : -1;
    const seam = puff < 0.22;
    b.emit(x * 0.82, -0.48 + top * puff * 0.22, z * 0.5, seam ? mixc(C.white, C.lav, 0.4) : mixc(C.lav, C.violet, rng() * 0.5), seam ? 0.9 : 0.6 + rng() * 0.4);
  });
  // ghost floating above the pillow, eyes left as holes
  const GX = -0.4; const GY = 0.25; const GZ = 0.05; const R = 0.3;
  b.part(0.26, () => {
    let x; let y; let z;
    if (rng() < 0.5) { const [ux, uy, uz] = unit(rng); x = ux * R; y = Math.abs(uy) * R * 1.15; z = uz * R; }
    else {
      const a = rng() * Math.PI * 2; const t = rng(); const rr = R * (1 + t * 0.22);
      x = Math.cos(a) * rr; z = Math.sin(a) * rr; y = -t * (0.36 + Math.sin(a * 7) * 0.06);
    }
    let col = mixc(C.white, C.silver, rng() * 0.5);
    if (z > 0) {
      const eye = (dx) => ((x - dx) / 0.055) ** 2 + ((y - 0.08) / 0.085) ** 2 < 1;
      if (eye(-0.11) || eye(0.11)) col = scaleC(C.violet, 0.1);
      else if ((x / 0.06) ** 2 + ((y + 0.08) / 0.04) ** 2 < 1) col = scaleC(C.violet, 0.12);
      else if (((Math.abs(x) - 0.2) / 0.05) ** 2 + ((y + 0.02) / 0.03) ** 2 < 1) col = C.pink;
    }
    b.emit(GX + x, GY + y, GZ + z, col, 0.6 + rng() * 0.5);
  });
  b.part(0.24, () => textPoint(b, rng, text, { scale: 0.5, cx: 0.45, cy: 0.3, cz: 0, depth: 0.1, colTop: C.gold, colBottom: C.pink, size: 1.05 }));
  b.part(0.04, () => { // a few floating "z" sparks over the pillow
    const k = (rng() * 3) | 0; const s = 0.05 + k * 0.025; const t = rng();
    const zx = 0.2 + k * 0.14; const zy = -0.12 + k * 0.16;
    const seg = t < 0.33 ? [t / 0.33 * 2 - 1, 1] : t < 0.66 ? [1 - (t - 0.33) / 0.33 * 2, 1 - (t - 0.33) / 0.33 * 2] : [(t - 0.66) / 0.34 * 2 - 1, -1];
    b.emit(zx + seg[0] * s, zy + seg[1] * s, 0.3, C.mint, 0.9);
  });
  b.rest(() => sparkle(b, rng, 1.25, [C.lav, C.gold, C.white]));
  return b.s;
}

/** 5 — a big 3D "16" under a crown of little stars. */
export function sixteenCrown(n, rng, { text = new Float32Array(0) } = {}) {
  const b = builder(n);
  b.part(0.52, () => textPoint(b, rng, text, { scale: 0.95, cx: 0, cy: -0.15, cz: 0, depth: 0.16, colTop: C.gold, colBottom: C.blush, size: 1.1 }));
  // crown: 7 five-point stars on a ring above the number
  b.part(0.24, () => {
    const k = (rng() * 7) | 0; const a = (k / 7) * Math.PI * 2;
    const cx = Math.cos(a) * 0.62; const cz = Math.sin(a) * 0.36; const cy = 0.62 + Math.sin(a * 2) * 0.03;
    const p = (rng() * 10) | 0; const t = rng();
    const ang = (q) => -Math.PI / 2 + (q * Math.PI) / 5; const rad = (q) => (q % 2 ? 0.045 : 0.11);
    const x0 = Math.cos(ang(p)) * rad(p); const y0 = -Math.sin(ang(p)) * rad(p);
    const x1 = Math.cos(ang(p + 1)) * rad(p + 1); const y1 = -Math.sin(ang(p + 1)) * rad(p + 1);
    b.emit(cx + x0 + (x1 - x0) * t, cy + y0 + (y1 - y0) * t, cz, mixc(C.gold, C.white, rng() * 0.5), 1 + rng() * 0.5);
  });
  b.part(0.14, () => { // tilted sparkle ring
    const a = rng() * Math.PI * 2; const r = 1.0 + gauss(rng) * 0.04;
    const x = Math.cos(a) * r; const z = Math.sin(a) * r * 0.35; const y = -0.15 + Math.sin(a) * 0.18;
    b.emit(x, y, z, mixc(C.pink, C.violet, rng()), 0.6 + rng() * 0.6);
  });
  b.rest(() => sparkle(b, rng, 1.3, [C.gold, C.pink, C.blue, C.mint, C.white]));
  return b.s;
}

/** Name → builder. Text-based builders read `texts[name]`. */
export const OBJECT_BUILDERS = { pig: pigHead, mic: micLaugh, school: schoolWalkAway, cozy: cozyFavorites, sixteen: sixteenCrown };
/** How each object likes to be viewed: tiltX looks down a little onto ground-based scenes. */
export const OBJECT_VIEW = { school: { tiltX: 0.55 }, cozy: { tiltX: 0.2 } };
/** The text each object needs rasterised (Mali, bold). */
export const OBJECT_TEXT = { mic: '555', cozy: 'π', sixteen: '16' };

export function buildObject(name, n, rng, text) {
  const fn = OBJECT_BUILDERS[name] || OBJECT_BUILDERS.pig;
  return fn(n, rng, { text: text || new Float32Array(0) });
}
