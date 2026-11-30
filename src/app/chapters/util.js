import * as THREE from 'three';

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** World point → CSS pixel coords. */
export function toScreen(camera, v) {
  const p = v.clone().project(camera);
  return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight, p.z];
}

/** Subscribe to canvas pointer events; returns unsubscribe. */
export function onPointer(canvas, { down, move, up }) {
  const d = (e) => down?.(e); const m = (e) => move?.(e); const u = (e) => up?.(e);
  canvas.addEventListener('pointerdown', d);
  window.addEventListener('pointermove', m);
  window.addEventListener('pointerup', u);
  window.addEventListener('pointercancel', u);
  return () => {
    canvas.removeEventListener('pointerdown', d);
    window.removeEventListener('pointermove', m);
    window.removeEventListener('pointerup', u);
    window.removeEventListener('pointercancel', u);
  };
}

/** Wait for one tap anywhere on the canvas (or UI layer). */
export function nextTap(canvas) {
  return new Promise((resolve) => {
    const f = (e) => { canvas.removeEventListener('pointerdown', f); resolve(e); };
    canvas.addEventListener('pointerdown', f);
  });
}

/** Smoothly animate a numeric property over time on the loop. */
export function tweenValue(loop, { from, to, duration, ease = (k) => k * k * (3 - 2 * k), onUpdate }) {
  return new Promise((resolve) => {
    let t = 0;
    const off = loop.onFrame((dt) => {
      t += dt;
      const k = Math.min(1, t / duration);
      let failed = false;
      try { onUpdate(from + (to - from) * ease(k)); } catch (err) { failed = true; console.error('tween update failed; finishing early', err); }
      // a broken tween still finishes, so nothing awaiting it can hang
      if (k >= 1 || failed) { off(); resolve(); }
    });
  });
}

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
