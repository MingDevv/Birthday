import { describe, it, expect } from 'vitest';
import { createTapCounter } from '../src/app/logic/taps.js';

const clock = () => { let t = 0; return { now: () => t, advance: (ms) => { t += ms; } }; };

describe('tap counter', () => {
  it('5 taps within 2s fires on the 5th', () => {
    const c = clock(); const k = createTapCounter({ n: 5, windowMs: 2500, now: c.now });
    const r = [];
    for (let i = 0; i < 5; i++) { r.push(k.tap()); c.advance(400); }
    expect(r).toEqual([false, false, false, false, true]);
  });
  it('5 taps spread over 3s does not fire', () => {
    const c = clock(); const k = createTapCounter({ n: 5, windowMs: 2500, now: c.now });
    const r = [];
    for (let i = 0; i < 5; i++) { r.push(k.tap()); c.advance(750); }
    expect(r.includes(true)).toBe(false);
  });
  it('resets after success', () => {
    const c = clock(); const k = createTapCounter({ n: 5, windowMs: 2500, now: c.now });
    for (let i = 0; i < 5; i++) k.tap();
    const r = [];
    for (let i = 0; i < 4; i++) r.push(k.tap());
    expect(r.includes(true)).toBe(false);
  });
});
