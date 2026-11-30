import { describe, it, expect } from 'vitest';
import { parseFlags } from '../src/app/core/flags.js';
import { createDirector } from '../src/app/core/director.js';
import { createProgress } from '../src/app/core/progress.js';
import { clampDt } from '../src/app/core/loop.js';
import { fitScale } from '../src/app/core/viewport.js';

function mapStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function fakeChapters(log, disposed) {
  return [1, 2, 3].map((id) => ({
    id,
    run: async () => { log.push(id); await Promise.resolve(); },
    dispose: () => { disposed[id] = (disposed[id] || 0) + 1; }
  }));
}

describe('flags', () => {
  it('parses chapter, gate, tier', () => {
    expect(parseFlags('?ch=4&skipgate=1&tier=low')).toEqual({ ch: 4, skipGate: true, tier: 'low', fps: false, noMic: false, qa: false, nobloom: false, demo: null });
  });
  it('rejects out-of-range chapter', () => {
    expect(parseFlags('?ch=9').ch).toBe(null);
  });
});

describe('director', () => {
  it('runs chapters in order', async () => {
    const log = []; const disposed = {};
    const d = createDirector({ chapters: fakeChapters(log, disposed), ctx: {} });
    await d.start();
    expect(log).toEqual([1, 2, 3]);
    expect(disposed).toEqual({ 1: 1, 2: 1, 3: 1 });
  });
  it('start(from) skips earlier chapters', async () => {
    const log = [];
    const d = createDirector({ chapters: fakeChapters(log, {}), ctx: {} });
    await d.start(2);
    expect(log).toEqual([2, 3]);
  });
  it('ignores advance while busy', async () => {
    const log = [];
    const d = createDirector({ chapters: fakeChapters(log, {}), ctx: {} });
    const a = d.goTo(3);
    const b = d.goTo(3);
    expect(d.busy).toBe(true);
    await Promise.all([a, b]);
    expect(log).toEqual([3]);
  });
});

describe('progress', () => {
  it('survives throwing storage', () => {
    const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
    const p = createProgress(bad);
    expect(p.unlocked).toBe(false);
    expect(() => p.setUnlocked()).not.toThrow();
    expect(() => p.reset()).not.toThrow();
  });
  it('persists', () => {
    const s = mapStorage();
    createProgress(s).setFinished();
    expect(createProgress(s).finished).toBe(true);
    expect(createProgress(s).unlocked).toBe(false);
  });
  it('works with no storage at all', () => {
    expect(createProgress(undefined).finished).toBe(false);
  });
});

describe('loop + viewport', () => {
  it('clamps dt', () => {
    expect(clampDt(5)).toBe(0.1);
    expect(clampDt(0.016)).toBe(0.016);
    expect(clampDt(-1)).toBe(0);
  });
  it('fitScale uses shorter side', () => {
    // fraction of the shorter screen side (in pixels) covered by a unit-radius shape
    const visibleH = 2 * 10 * Math.tan((50 * Math.PI) / 360);
    const frac = (w, h) => ((fitScale(w, h) * 2) / visibleH) * h / Math.min(w, h);
    expect(frac(390, 844)).toBeCloseTo(0.8);
    expect(frac(844, 390)).toBeCloseTo(0.8);
    expect(frac(1440, 900)).toBeCloseTo(0.8);
  });
});

import { runSubs } from '../src/app/core/loop.js';
describe('frame loop', () => {
  it('a throwing subscriber is dropped and the others keep running', () => {
    const seen = []; const errors = [];
    const subs = new Set([() => seen.push('a'), () => { throw new Error('boom'); }, () => seen.push('c')]);
    runSubs(subs, 0.016, 1, (e) => errors.push(e.message));
    runSubs(subs, 0.016, 2, (e) => errors.push(e.message));
    expect(seen).toEqual(['a', 'c', 'a', 'c']);
    expect(errors).toEqual(['boom']);
    expect(subs.size).toBe(2);
  });
});
