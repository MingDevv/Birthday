import { describe, it, expect } from 'vitest';
import { CONSTELLATIONS } from '../src/app/data/constellations.js';
import { createTracer } from '../src/app/logic/tracer.js';

describe('constellation data', () => {
  it('has 5 memories + pig', () => {
    expect(CONSTELLATIONS.length).toBe(6);
    expect(CONSTELLATIONS.filter((c) => typeof c.id === 'number').map((c) => c.id)).toEqual([1, 2, 3, 4, 5]);
    expect(CONSTELLATIONS.at(-1).id).toBe('pig');
  });
  it('each has 5..8 trace stars inside [-1,1]', () => {
    for (const c of CONSTELLATIONS) {
      expect(c.stars.length).toBeGreaterThanOrEqual(5);
      expect(c.stars.length).toBeLessThanOrEqual(8);
      for (const [x, y] of c.stars) { expect(Math.abs(x)).toBeLessThanOrEqual(1); expect(Math.abs(y)).toBeLessThanOrEqual(1); }
    }
  });
  it('drawings are polylines inside [-1,1]', () => {
    for (const c of CONSTELLATIONS) {
      expect(c.drawing.length).toBeGreaterThanOrEqual(1);
      for (const line of c.drawing) {
        expect(line.length).toBeGreaterThanOrEqual(2);
        for (const [x, y] of line) { expect(Math.abs(x)).toBeLessThanOrEqual(1); expect(Math.abs(y)).toBeLessThanOrEqual(1); }
      }
    }
  });
  it('skyPos inside the visible frame', () => {
    for (const c of CONSTELLATIONS) { expect(Math.abs(c.skyPos[0])).toBeLessThanOrEqual(0.9); expect(Math.abs(c.skyPos[1])).toBeLessThanOrEqual(0.9); }
  });
});

describe('tracer', () => {
  const stars = [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5], [-0.5, 0.5]];
  const clock = () => { let t = 0; return { now: () => t, advance: (ms) => { t += ms; } }; };
  it('in-order hits finish on the last star', () => {
    const tr = createTracer({ stars });
    const res = stars.map(([x, y]) => tr.pointer(x, y));
    expect(res.map((r) => r.hit)).toEqual([0, 1, 2, 3, 4]);
    expect(res.at(-1).done).toBe(true);
    expect(res.slice(0, -1).some((r) => r.done)).toBe(false);
  });
  it('out-of-order does not advance', () => {
    const tr = createTracer({ stars });
    expect(tr.pointer(0.5, 0.5).hit).toBe(null);
    expect(tr.next).toBe(0);
  });
  it('hit radius ~0.11', () => {
    const tr = createTracer({ stars });
    expect(tr.pointer(0.08, 0).hit).toBe(0);
    expect(tr.pointer(0.5 + 0.12, 0).hit).toBe(null);
  });
  it('idleFor grows and resets on hit', () => {
    const c = clock(); const tr = createTracer({ stars, now: c.now });
    c.advance(3000);
    expect(tr.idleFor()).toBe(3000);
    tr.pointer(0, 0);
    expect(tr.idleFor()).toBe(0);
  });
  it('after done further pointers are ignored', () => {
    const tr = createTracer({ stars });
    stars.forEach(([x, y]) => tr.pointer(x, y));
    expect(tr.pointer(0, 0)).toEqual({ hit: null, done: true });
  });
});

describe('tracer with live star positions', () => {
  it('reads stars from a function each time', () => {
    let offset = 0;
    const tr = createTracer({ stars: () => [[0 + offset, 0], [1 + offset, 0], [2 + offset, 0], [3 + offset, 0], [4 + offset, 0]] });
    offset = 0.5;
    expect(tr.pointer(0, 0).hit).toBe(null);
    expect(tr.pointer(0.5, 0).hit).toBe(0);
  });
});
