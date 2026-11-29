import { describe, it, expect } from 'vitest';
import { makeRng } from '../src/app/stardust/rng.js';
import { giftBox, gateRing, galaxy, drawing, starWithRing, cake, scatter, CAKE_WICK_TOP } from '../src/app/stardust/shapes.js';
import { pointsFromAlphaMask } from '../src/app/stardust/textPoints.js';

const N = 5000;
const radius = (p, i) => Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
const maxR = (s) => { let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, radius(s.positions, i)); return m; };
const noNaN = (arr) => arr.every((v) => Number.isFinite(v));

const unitShapes = {
  giftBox: (r) => giftBox(N, r, { lid: 0 }),
  giftBoxOpen: (r) => giftBox(N, r, { lid: 1 }),
  gateRing: (r) => gateRing(N, r),
  starWithRing: (r) => starWithRing(N, r, null),
  cake: (r) => cake(N, r, { candles: 16, lit: Array(16).fill(true) }),
  drawing: (r) => drawing([[[-1, 0], [1, 0]], [[0, -1], [0, 1]]], N, r),
  scatter: (r) => scatter(N, r, 1)
};

describe('rng', () => {
  it('is deterministic and in [0,1)', () => {
    const a = makeRng(7); const b = makeRng(7);
    for (let i = 0; i < 100; i++) { const x = a(); expect(x).toBe(b()); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); }
  });
});

describe('shapes', () => {
  for (const [name, make] of Object.entries(unitShapes)) {
    it(`${name}: lengths, finite, bounded`, () => {
      const s = make(makeRng(1));
      expect(s.positions.length).toBe(N * 3);
      expect(s.colors.length).toBe(N * 3);
      expect(s.sizes.length).toBe(N);
      expect(noNaN(s.positions) && noNaN(s.colors) && noNaN(s.sizes)).toBe(true);
      expect(maxR(s)).toBeLessThanOrEqual(1.3);
    });
    it(`${name}: deterministic`, () => {
      expect(make(makeRng(3)).positions).toEqual(make(makeRng(3)).positions);
    });
  }

  it('galaxy radius ≤ 6.5 and warm core', () => {
    const s = galaxy(N, makeRng(1));
    expect(maxR(s)).toBeLessThanOrEqual(6.5);
    expect(maxR(s)).toBeGreaterThan(4);
    let r = 0; let b = 0; let n = 0;
    for (let i = 0; i < N; i++) {
      if (radius(s.positions, i) < 1) { r += s.colors[i * 3]; b += s.colors[i * 3 + 2]; n++; }
    }
    expect(n).toBeGreaterThan(50);
    expect(r / n).toBeGreaterThan(b / n);
  });

  it('cake with all candles out has no flame above the wick', () => {
    const s = cake(N, makeRng(1), { candles: 16, lit: Array(16).fill(false) });
    for (let i = 0; i < N; i++) expect(s.positions[i * 3 + 1]).toBeLessThanOrEqual(CAKE_WICK_TOP + 1e-6);
  });

  it('cake with lit candles has points above the wick', () => {
    const s = cake(N, makeRng(1), { candles: 16, lit: Array(16).fill(true) });
    let above = 0;
    for (let i = 0; i < N; i++) if (s.positions[i * 3 + 1] > CAKE_WICK_TOP) above++;
    expect(above).toBeGreaterThan(16);
  });

  it('drawing points lie on the supplied segment', () => {
    const s = drawing([[[-0.5, 0.2], [0.5, 0.2]]], N, makeRng(2), { jitter: 0.01 });
    for (let i = 0; i < N; i++) {
      const x = s.positions[i * 3]; const y = s.positions[i * 3 + 1];
      expect(Math.abs(y - 0.2)).toBeLessThanOrEqual(0.05);
      expect(x).toBeGreaterThanOrEqual(-0.55);
      expect(x).toBeLessThanOrEqual(0.55);
    }
  });
});

describe('text points', () => {
  it('samples only set pixels', () => {
    const w = 4; const h = 2; const alpha = new Uint8Array(w * h);
    alpha[1 * w + 3] = 255;
    const pts = pointsFromAlphaMask(alpha, w, h, 50, makeRng(1));
    expect(pts.length).toBe(100);
    // long side = 4 px → pixel centre (3.5, 1.5) maps to x = (3.5/4)*2-1 = 0.75, y = -((1.5-1)/4)*2 = -0.25
    for (let i = 0; i < 50; i++) {
      expect(Math.abs(pts[i * 2] - 0.75)).toBeLessThanOrEqual(0.26);
      expect(Math.abs(pts[i * 2 + 1] + 0.25)).toBeLessThanOrEqual(0.26);
    }
  });
  it('returns zeros-free array even for an empty mask', () => {
    const pts = pointsFromAlphaMask(new Uint8Array(4), 2, 2, 10, makeRng(1));
    expect(pts.length).toBe(20);
    expect(noNaN(Array.from(pts))).toBe(true);
  });
});

describe('cake stability', () => {
  it('putting out a candle moves only that candle\'s flame points', () => {
    const lit = Array(16).fill(true);
    const a = cake(N, makeRng(5), { candles: 16, lit });
    const lit2 = lit.slice(); lit2[3] = false;
    const b = cake(N, makeRng(5), { candles: 16, lit: lit2 });
    let moved = 0;
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(a.positions[i * 3] - b.positions[i * 3], a.positions[i * 3 + 1] - b.positions[i * 3 + 1], a.positions[i * 3 + 2] - b.positions[i * 3 + 2]);
      if (d > 1e-6) { moved++; expect(b.tags[i]).toBe(2); }
    }
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(N * 0.01);
  });
});
