/** True on the nth tap inside a sliding window; resets after firing. */
export function createTapCounter({ n = 5, windowMs = 2500, now = () => performance.now() } = {}) {
  let times = [];
  return {
    tap() {
      const t = now();
      times = times.filter((x) => t - x <= windowMs);
      times.push(t);
      if (times.length >= n) { times = []; return true; }
      return false;
    }
  };
}
