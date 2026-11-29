/** Star-keypad passcode: wrong resets digits; hint from the `hintAfter`-th wrong attempt. */
export function createPasscode({ code = '040953', hintAfter = 3 } = {}) {
  let digits = ''; let wrong = 0;
  return {
    enter(d) {
      digits += String(d);
      if (digits.length < code.length) return { status: 'typing', length: digits.length, showHint: wrong >= hintAfter };
      const ok = digits === code;
      digits = '';
      if (ok) return { status: 'ok', length: code.length, showHint: false };
      wrong += 1;
      return { status: 'wrong', length: 0, showHint: wrong >= hintAfter };
    },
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
