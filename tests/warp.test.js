import { describe, it, expect } from 'vitest';
import { stepWarp, initialWarp } from '../src/app/logic/warp.js';
import { makeRng } from '../src/app/stardust/rng.js';

const run = (secs, holding, opts = {}, s = initialWarp()) => {
  let crossed = 0;
  for (let t = 0; t < secs; t += 1 / 60) { s = stepWarp(s, 1 / 60, holding, opts); if (s.crossed) crossed++; }
  return { s, crossed };
};

describe('stepWarp', () => {
  it('holding 6s reaches 2570', () => {
    expect(run(6, true).s.year).toBe(2570);
  });
  it('a full hold takes about 5s', () => {
    expect(run(4, true).s.year).toBeLessThan(2570);
  });
  it('year never decreases over random hold/release', () => {
    const rng = makeRng(3); let s = initialWarp(); let last = s.year;
    for (let i = 0; i < 2000; i++) { s = stepWarp(s, 1 / 60, rng() < 0.5); expect(s.year).toBeGreaterThanOrEqual(last); last = s.year; }
  });
  it('releasing keeps speed ≥ 0.25 after starting', () => {
    const { s } = run(2, true);
    const r = run(5, false, {}, s).s;
    expect(r.speed).toBeGreaterThanOrEqual(0.25 - 1e-9);
  });
  it('clamps dt', () => {
    const big = stepWarp(initialWarp(), 5, true);
    expect(big.distance).toBeLessThanOrEqual(0.1 * 3.4 + 1e-9);
  });
  it('crosses exactly 16 times', () => {
    expect(run(10, true).crossed).toBe(16);
  });
  it('stays at 16 at the end', () => {
    const { s } = run(20, true);
    expect(s.distance).toBe(16);
    expect(s.year).toBe(2570);
  });
  it('reduced motion is about twice as fast', () => {
    expect(run(3, true, { reducedMotion: true }).s.year).toBe(2570);
  });
});
