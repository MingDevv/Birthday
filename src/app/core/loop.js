export const MAX_DT = 0.1;
export const clampDt = (s) => Math.min(MAX_DT, Math.max(0, s));

/**
 * Run every frame subscriber; one that throws is reported once and dropped,
 * so a single bad animation can never freeze the whole show.
 */
export function runSubs(subs, dt, t, onError = (err) => console.error('frame callback failed; removed', err)) {
  for (const fn of subs) {
    try { fn(dt, t); } catch (err) { subs.delete(fn); onError(err); }
  }
}

/** rAF loop with clamped dt and frame subscribers. */
export function createLoop({ renderer, scene, camera, render }) {
  const subs = new Set();
  let raf = 0; let last = 0; let t = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? clampDt((now - last) / 1000) : 0;
    last = now; t += dt;
    runSubs(subs, dt, t);
    try { if (render) render(dt, t); else renderer.render(scene, camera); } catch (err) { console.error('render failed', err); }
  };
  return {
    onFrame(fn) { subs.add(fn); return () => subs.delete(fn); },
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    get time() { return t; }
  };
}
