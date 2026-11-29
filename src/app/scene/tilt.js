const clamp1 = (v) => Math.max(-1, Math.min(1, v));

/** Device orientation relative to a base pose → parallax in [-1, 1]. Pure. */
export function mapOrientation(beta, gamma, base) {
  return [clamp1((gamma - base.gamma) / 25), clamp1((beta - base.beta) / 25)];
}

async function defaultPermission() {
  const DOE = globalThis.DeviceOrientationEvent;
  if (!DOE) return 'unsupported';
  if (typeof DOE.requestPermission !== 'function') return 'granted';
  try { return (await DOE.requestPermission()) === 'granted' ? 'granted' : 'denied'; } catch { return 'denied'; }
}

/**
 * Parallax input: gyro when granted, pointer drag always available.
 * onChange gets raw clamped targets; smoothing is the consumer's job.
 */
export function createTilt({ element, onChange, permissionFn = defaultPermission }) {
  let base = null;
  let drag = null;
  let dragOffset = [0, 0];
  const onOrient = (e) => {
    if (e.beta == null || e.gamma == null) return;
    if (!base) base = { beta: e.beta, gamma: e.gamma };
    onChange(...mapOrientation(e.beta, e.gamma, base));
  };
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, start: dragOffset.slice() }; };
  const move = (e) => {
    if (!drag) return;
    dragOffset = [clamp1(drag.start[0] + (e.clientX - drag.x) / 160), clamp1(drag.start[1] + (e.clientY - drag.y) / 160)];
    onChange(dragOffset[0], dragOffset[1]);
  };
  const up = () => { drag = null; };
  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return {
    /** Must be called from inside a user tap on iOS. */
    async requestPermission() {
      const r = await permissionFn();
      if (r === 'granted') window.addEventListener('deviceorientation', onOrient);
      return r;
    },
    recenter() { base = null; },
    dispose() {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('deviceorientation', onOrient);
    }
  };
}
