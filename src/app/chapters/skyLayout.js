import * as THREE from 'three';
import { CONSTELLATIONS } from '../data/constellations.js';
import { PALETTE } from '../theme.js';
import { gauss } from '../stardust/rng.js';

export const SKY_CAM_Z = 10;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const DUST = PALETTE.dust.map(hex);
const WHITE = hex('#fff4fa'); const PINK = hex('#ff9ccf'); const WARM = hex('#ffd59a');
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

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
export function skyShape(n, rng, layout, { completed = [], focus = null, showPig = true, planets = false } = {}) {
  const s = { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
  const put = (i, v, c, size) => { s.positions.set([v.x, v.y, v.z], i * 3); s.colors.set(c, i * 3); s.sizes[i] = size; };
  const items = layout.items.filter((it) => showPig || it.c.id !== 'pig');
  const done = items.filter((it) => completed.includes(it.c.id) && it.c.id === 'pig');
  const focusItem = focus != null ? layout.byId(focus) : null;

  const nFocus = focusItem ? Math.floor(n * 0.34) : 0;
  const nLines = done.length ? Math.floor(n * 0.05 * done.length) : 0;
  // with planets, the memory spots hold 3D planets, so only the hidden pig keeps star points
  const starItems = planets ? items.filter((it) => it.c.id === 'pig') : items;
  const totalStars = starItems.reduce((a, it) => a + it.stars.length, 0);
  const nStars = totalStars ? Math.floor(n * (planets ? 0.02 : 0.12)) : 0;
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
    let r = (k / nStars) * totalStars; let it = starItems[0]; let si = 0;
    for (const cand of starItems) { if (r < cand.stars.length) { it = cand; si = Math.floor(r); break; } r -= cand.stars.length; }
    const isPig = it.c.id === 'pig';
    if (!isPig) {
      // memory star: one big glowing star with a soft four-point flare; pink once visited
      const visited = completed.includes(it.c.id);
      const base = it.center; const L = it.scale; const u = rng();
      let dx; let dy; let size; let b;
      if (u < 0.5) { dx = gauss(rng) * 0.035 * L; dy = gauss(rng) * 0.035 * L; size = 1.4 + rng() * 1.6; b = 1; }
      else if (u < 0.78) {
        const t = Math.pow(rng(), 1.8) * (rng() < 0.5 ? -1 : 1) * 0.42 * L;
        if (rng() < 0.5) { dx = t; dy = gauss(rng) * 0.006 * L; } else { dx = gauss(rng) * 0.006 * L; dy = t; }
        size = 0.9 + rng() * 0.6; b = 1 - Math.abs(t) / (0.5 * L);
      } else { const a = rng() * Math.PI * 2; const rr = (0.1 + Math.abs(gauss(rng)) * 0.08) * L; dx = Math.cos(a) * rr; dy = Math.sin(a) * rr; size = 0.6 + rng() * 0.5; b = 0.45; }
      const col = visited ? mix3(PINK, WHITE, 0.25) : mix3(WARM, WHITE, 0.55);
      put(i, new THREE.Vector3(base.x + dx, base.y + dy, base.z), [col[0] * b, col[1] * b, col[2] * b], size * (visited ? 0.8 : 1));
      continue;
    }
    const base = it.stars[si];
    const spread = rng() < 0.75 ? 0.025 : 0.09;
    const v = new THREE.Vector3(base.x + gauss(rng) * spread * it.scale, base.y + gauss(rng) * spread * it.scale, base.z);
    const bright = 0.38 * (spread < 0.05 ? 1 : 0.45);
    put(i, v, [WHITE[0] * bright, (WHITE[1] - 0.15) * bright, WHITE[2] * bright], (spread < 0.05 ? 1.2 + rng() * 1.2 : 0.6) * 0.8);
  }
  for (; i < n; i++) {
    const v = new THREE.Vector3((rng() * 2 - 1) * layout.halfW * 1.35, (rng() * 2 - 1) * layout.halfH * 1.25, -4 + rng() * 5);
    const c = DUST[(rng() * DUST.length) | 0]; const b = 0.18 + rng() * 0.35;
    put(i, v, [c[0] * b, c[1] * b, c[2] * b], 0.4 + Math.pow(rng(), 3) * 1.4);
  }
  return s;
}
