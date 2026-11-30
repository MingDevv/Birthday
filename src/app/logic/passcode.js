/**
 * Ming's birthday (4 Sep 2553 / 2010) in every way people type a date, like the old site:
 * 040953 · 40953 · 4953 · 04092553 · 4092553 · 492553, and the same with 2010 / 10.
 * No accepted code is the start of another, so an exact match can unlock straight away.
 */
export const ACCEPTED_CODES = ['040953', '40953', '4953', '04092553', '4092553', '492553', '040910', '40910', '4910', '04092010', '4092010', '492010'];
export const MAX_DIGITS = 8;

/**
 * Star-keypad passcode: unlocks the moment the digits equal an accepted code.
 * Wrong when the ✓ key is pressed, when 6+ digits can no longer become a code, or at 8 digits.
 * Wrong resets the digits; the hint shows from the `hintAfter`-th wrong attempt.
 */
export function createPasscode({ codes = ACCEPTED_CODES, hintAfter = 3 } = {}) {
  let digits = ''; let wrong = 0;
  const fail = () => { digits = ''; wrong += 1; return { status: 'wrong', length: 0, showHint: wrong >= hintAfter }; };
  return {
    enter(d) {
      digits += String(d);
      if (codes.includes(digits)) { const length = digits.length; digits = ''; return { status: 'ok', length, showHint: false }; }
      const couldBe = codes.some((c) => c.startsWith(digits));
      if (digits.length >= MAX_DIGITS || (!couldBe && digits.length >= 6)) return fail();
      return { status: 'typing', length: digits.length, showHint: wrong >= hintAfter };
    },
    /** The ✓ key: check what has been typed so far. */
    submit() { return digits.length ? fail() : { status: 'typing', length: 0, showHint: wrong >= hintAfter }; },
    clear() { digits = ''; },
    get length() { return digits.length; }
  };
}

/** Summed forward drag along the ribbon direction, normalised to 0.35 × screen height. */
export function ribbonProgress(path, dir, screenH = 844) {
  const len = Math.hypot(dir[0], dir[1]) || 1;
  const ux = dir[0] / len; const uy = dir[1] / len;
  let sum = 0;
  for (let i = 1; i < path.length; i++) {
    const d = (path[i][0] - path[i - 1][0]) * ux + (path[i][1] - path[i - 1][1]) * uy;
    sum = Math.max(0, sum + d);
  }
  return Math.min(1, sum / (0.35 * screenH));
}
