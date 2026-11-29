import { describe, it, expect } from 'vitest';
import { blendInto, pointMorph } from '../src/app/stardust/morph.js';

describe('morph blend (CPU mirror of the shader)', () => {
  const from = new Float32Array([0, 0, 0, 1, 1, 1]);
  const to = new Float32Array([2, 0, 0, -1, -1, -1]);
  const seeds = new Float32Array([0.1, 0.9]);
  it('morph 0 equals from, morph 1 equals to', () => {
    const out = new Float32Array(6);
    blendInto(out, from, to, seeds, 0, { stagger: 0.4, swirl: 0.6 });
    expect(Array.from(out)).toEqual(Array.from(from));
    blendInto(out, from, to, seeds, 1, { stagger: 0.4, swirl: 0.6 });
    for (let i = 0; i < 6; i++) expect(out[i]).toBeCloseTo(to[i]);
  });
  it('later seeds start later', () => {
    expect(pointMorph(0.3, 0.1, 0.4)).toBeGreaterThan(pointMorph(0.3, 0.9, 0.4));
    expect(pointMorph(1, 0.99, 0.4)).toBe(1);
  });
});
