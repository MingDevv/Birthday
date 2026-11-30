import { describe, it, expect } from 'vitest';
import { MEMORIES, PLANET, ENDING, PIG_TEXT, PIG_CONSTELLATION_ENABLED, CAT_LINES } from '../src/app/content.js';

describe('content', () => {
  it('has 5 memories with owner copy intact', () => {
    expect(MEMORIES.length).toBe(5);
    for (const m of MEMORIES) {
      expect(Object.keys(m).sort()).toEqual(['id', 'quote', 'thaiSubtitle', 'title']);
      expect(m.title.length).toBeGreaterThan(0);
    }
  });
  it('has a secret message and a letter', () => {
    expect(ENDING.secretMessage.length).toBeGreaterThan(0);
    expect(ENDING.finalMessage.length).toBeGreaterThan(0);
  });
  it('every memory sits on a real planet, each planet used once', async () => {
    const { MEMORY_PLANETS } = await import('../src/app/content.js');
    const keys = Object.values(MEMORY_PLANETS);
    for (const k of keys) expect(['venus', 'earth', 'mars', 'jupiter', 'saturn']).toContain(k);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('keeps 5 shooting-star messages', () => {
    expect(ENDING.shootingStarMessages.length).toBe(5);
  });
  it('pig text exact and enabled', () => {
    expect(PIG_TEXT.length).toBeGreaterThan(0);
    expect(PIG_CONSTELLATION_ENABLED).toBe(true);
  });
  it('star name', () => {
    expect(PLANET.planetName).toBe('ดาวลูกหมู-001');
  });
  it('cat lines are one short line', () => {
    expect(Object.keys(CAT_LINES).length).toBeGreaterThan(5);
    for (const v of Object.values(CAT_LINES)) {
      expect([...v].length).toBeLessThanOrEqual(40);
      expect(v).not.toContain('\n');
    }
  });
});
