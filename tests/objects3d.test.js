import { describe, it, expect } from 'vitest';
import { makeRng } from '../src/app/stardust/rng.js';
import { OBJECT_BUILDERS, OBJECT_TEXT, buildObject } from '../src/app/stardust/objects3d.js';
import { MEMORY_PLANETS, PIG_OBJECT, MEMORIES } from '../src/app/content.js';
import { SOLAR_PLANETS as PLANETS } from '../src/app/scene/solarSystem.js';

const N = 6000;
// stand-in for rasterised text: a filled 2D block
const fakeText = () => { const r = makeRng(3); const a = new Float32Array(4000); for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1; return a; };

describe('3D memory objects', () => {
  for (const name of Object.keys(OBJECT_BUILDERS)) {
    it(`${name}: fills every point, finite, inside radius 2`, () => {
      const s = buildObject(name, N, makeRng(1), OBJECT_TEXT[name] ? fakeText() : null);
      expect(s.positions.length).toBe(N * 3);
      let maxR = 0; let zeroSize = 0;
      for (let i = 0; i < N; i++) {
        const x = s.positions[i * 3]; const y = s.positions[i * 3 + 1]; const z = s.positions[i * 3 + 2];
        expect(Number.isFinite(x + y + z)).toBe(true);
        maxR = Math.max(maxR, Math.hypot(x, y, z));
        if (s.sizes[i] <= 0) zeroSize++;
      }
      expect(maxR).toBeLessThan(2);
      expect(zeroSize).toBe(0);
    });
  }
  it('text objects still build without text (no hang)', () => {
    for (const name of Object.keys(OBJECT_TEXT)) expect(buildObject(name, 500, makeRng(2), null).sizes[499]).toBeGreaterThan(0);
  });
  it('every memory maps to a real planet with a name and meaning', () => {
    for (const m of MEMORIES) { const p = PLANETS[MEMORY_PLANETS[m.id]]; expect(p.name.length).toBeGreaterThan(2); expect(p.meaning.length).toBeGreaterThan(5); }
    expect(OBJECT_BUILDERS[PIG_OBJECT]).toBeTypeOf('function');
  });
});
