/** Hit stars in order; coordinates in screen units normalised by the shorter side. */
export function createTracer({ stars: starsIn, radius = 0.11, now = () => performance.now() }) {
  let next = 0; let lastHit = now();
  const getStars = typeof starsIn === 'function' ? starsIn : () => starsIn;
  return {
    pointer(x, y) {
      const stars = getStars();
      if (next >= stars.length) return { hit: null, done: true };
      const [sx, sy] = stars[next];
      if (Math.hypot(x - sx, y - sy) > radius) return { hit: null, done: false };
      const hit = next++;
      lastHit = now();
      return { hit, done: next >= stars.length };
    },
    get next() { return next; },
    idleFor() { return now() - lastHit; },
    reset() { next = 0; lastHit = now(); }
  };
}
