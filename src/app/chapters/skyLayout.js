import * as THREE from 'three';
import { CONSTELLATIONS } from '../data/constellations.js';
import { PALETTE } from '../theme.js';
import { gauss } from '../stardust/rng.js';

export const SKY_CAM_Z = 10;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const DUST = PALETTE.dust.map(hex);
const WHITE = hex('#fff4fa'); const PINK = hex('#ff9ccf');

/** Where each constellation sits in world space for the current viewport. */
export function computeLayout(camera) {
  const halfH = Math.tan((camera.fov * Math.PI) / 360) * SKY_CAM_Z;
  const halfW = halfH * camera.aspect;
  const L = Math.min(halfW, halfH) * 0.3;
  const items = CONSTELLATIONS.map((c) => {
    const center = new THREE.Vector3(c.skyPos[0] * halfW * 0.86, c.skyPos[1] * halfH * 0.86, c.skyPos[2]);
    const scale = c.id === 'pig' ? L * 0.7 : L;
    const local = (x, y) => new THREE.Vector3(center.x + x * scale, center.y + y * scale, center.z);
    return { c, center, scale, local, stars: c.stars.map(([x, y]) => local(x, y)) };
  });
  return { aspect: camera.aspect, halfW, halfH, L, items, byId: (id) => items.find((i) => i.c.id === id) };
}

/**
 * Sky made of stardust: dim background, bright trace stars per constellation,
 * finished constellations as soft lines, and optionally one focused drawing.
 */
export function skyShape(n, rng, layout, { completed = [], focus = null, showPig = true } = {}) {
  const s = { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
  const put = (i, v, c, size) => { s.positions.set([v.x, v.y, v.z], i * 3); s.colors.set(c, i * 3); s.sizes[i] = size; };
  const items = layout.items.filter((it) => showPig || it.c.id !== 'pig');
  const done = items.filter((it) => completed.includes(it.c.id));
  const focusItem = focus != null ? layout.byId(focus) : null;

  const nFocus = focusItem ? Math.floor(n * 0.34) : 0;
  const nLines = done.length ? Math.floor(n * 0.05 * done.length) : 0;
  const nStars = Math.floor(n * 0.12);
  const totalStars = items.reduce((a, it) => a + it.stars.length, 0);
  let i = 0;

  const segPoint = (lines, it) => {
    // random point along a random polyline segment (arc-length weighted is overkill here)
    const line = lines[(rng() * lines.length) | 0];
    const k = (rng() * (line.length - 1)) | 0; const f = rng();
    const [x0, y0] = line[k]; const [x1, y1] = line[Math.min(line.length - 1, k + 1)];
    return it.local(x0 + (x1 - x0) * f + gauss(rng) * 0.008, y0 + (y1 - y0) * f + gauss(rng) * 0.008);
  };

  for (let k = 0; k < nFocus; k++, i++) {
    const v = segPoint(focusItem.c.drawing, focusItem); v.z += (rng() - 0.5) * 0.04;
    put(i, v, [WHITE[0] - rng() * 0.05, WHITE[1] - rng() * 0.3, WHITE[2] - rng() * 0.1], 0.9 + rng() * 0.8);
  }
  for (let k = 0; k < nLines; k++, i++) {
    const it = done[k % done.length];
    put(i, segPoint(it.c.drawing, it), [PINK[0] * 0.75, PINK[1] * 0.7, PINK[2] * 0.8], 0.6 + rng() * 0.4);
  }
  for (let k = 0; k < nStars; k++, i++) {
    let r = (k / nStars) * totalStars; let it = items[0]; let si = 0;
    for (const cand of items) { if (r < cand.stars.length) { it = cand; si = Math.floor(r); break; } r -= cand.stars.length; }
    const base = it.stars[si];
    const isPig = it.c.id === 'pig';
    const spread = rng() < 0.75 ? 0.025 : 0.09;
    const v = new THREE.Vector3(base.x + gauss(rng) * spread * it.scale, base.y + gauss(rng) * spread * it.scale, base.z);
    const bright = (isPig ? 0.38 : 1) * (spread < 0.05 ? 1 : 0.45);
    put(i, v, [WHITE[0] * bright, (WHITE[1] - 0.15) * bright, WHITE[2] * bright], (spread < 0.05 ? 1.2 + rng() * 1.2 : 0.6) * (isPig ? 0.8 : 1));
  }
  for (; i < n; i++) {
    const v = new THREE.Vector3((rng() * 2 - 1) * layout.halfW * 1.35, (rng() * 2 - 1) * layout.halfH * 1.25, -4 + rng() * 5);
    const c = DUST[(rng() * DUST.length) | 0]; const b = 0.18 + rng() * 0.35;
    put(i, v, [c[0] * b, c[1] * b, c[2] * b], 0.4 + Math.pow(rng(), 3) * 1.4);
  }
  return s;
}
