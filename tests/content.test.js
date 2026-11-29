import { describe, it, expect } from 'vitest';
import { MEMORIES, PLANET, ENDING, PIG_TEXT, PIG_CONSTELLATION_ENABLED, CAT_LINES } from '../src/app/content.js';

describe('content', () => {
  it('has 5 memories with owner copy intact', () => {
    expect(MEMORIES.length).toBe(5);
    expect(MEMORIES[0].title).toBe('แพ้รอยยิ้มไอ่หมู');
    expect(MEMORIES[4].quote).toBe('มีความสุขมากๆนะไอ่อ้วนน💗');
    for (const m of MEMORIES) expect(Object.keys(m).sort()).toEqual(['id', 'quote', 'thaiSubtitle', 'title']);
  });
  it('uses the new secret message', () => {
    expect(ENDING.secretMessage).toBe('จักรวาลนี้มีคนดูได้คนเดียว คือเธอ');
  });
  it('keeps 5 shooting-star messages', () => {
    expect(ENDING.shootingStarMessages.length).toBe(5);
  });
  it('pig text exact and enabled', () => {
    expect(PIG_TEXT).toBe('หาเจอจนได้นะ กลุ่มดาวนี้คือเธอเองแหละไอ่หมู 🐷 เลิกอ้วนได้แล้ววว');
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
