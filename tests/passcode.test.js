import { describe, it, expect } from 'vitest';
import { createPasscode, ribbonProgress } from '../src/app/logic/passcode.js';

const type = (pc, s) => { let r; for (const d of s) r = pc.enter(d); return r; };

describe('passcode', () => {
  it('accepts 040953', () => {
    expect(type(createPasscode(), '040953').status).toBe('ok');
  });
  it('shows hint from the 3rd wrong attempt', () => {
    const pc = createPasscode();
    const r1 = type(pc, '111111'); const r2 = type(pc, '222222'); const r3 = type(pc, '333333');
    expect([r1.status, r2.status, r3.status]).toEqual(['wrong', 'wrong', 'wrong']);
    expect([r1.showHint, r2.showHint, r3.showHint]).toEqual([false, false, true]);
  });
  it('wrong attempt resets digits so the next try starts fresh', () => {
    const pc = createPasscode();
    type(pc, '111111');
    expect(type(pc, '040953').status).toBe('ok');
  });
  it('accepts every date format the old site took (e.g. 4953, 492553, 04092010)', () => {
    for (const c of ['040953', '40953', '4953', '04092553', '4092553', '492553', '040910', '40910', '4910', '04092010', '4092010', '492010']) {
      expect(type(createPasscode(), c).status).toBe('ok');
    }
  });
  it('a short wrong code fails on ✓', () => {
    const pc = createPasscode();
    expect(type(pc, '1142').status).toBe('typing');
    expect(pc.submit().status).toBe('wrong');
    expect(type(pc, '4953').status).toBe('ok');
  });
  it('8 digits that are not a code fail', () => {
    expect(type(createPasscode(), '04092554').status).toBe('wrong');
  });
  it('5 digits keeps typing', () => {
    const r = type(createPasscode(), '04095');
    expect(r.status).toBe('typing');
    expect(r.length).toBe(5);
  });
});

describe('ribbonProgress', () => {
  const h = 844;
  it('a drag along the ribbon of 0.35h reaches 1', () => {
    expect(ribbonProgress([[100, 400], [100 + 0.35 * h, 400]], [1, 0], h)).toBeCloseTo(1);
  });
  it('perpendicular drag gives ~0', () => {
    expect(ribbonProgress([[100, 400], [100, 400 + 0.35 * h]], [1, 0], h)).toBeLessThan(0.05);
  });
  it('clamps to [0,1] and ignores backwards drags', () => {
    expect(ribbonProgress([[0, 0], [2000, 0]], [1, 0], h)).toBe(1);
    expect(ribbonProgress([[300, 0], [0, 0]], [1, 0], h)).toBe(0);
  });
});
