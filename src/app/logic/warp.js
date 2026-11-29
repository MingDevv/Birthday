const TAU_UP = 0.8; const TAU_DOWN = 1.2; const RATE = 3.4; const FLOOR = 0.25; const MAX = 16;

export const initialWarp = () => ({ speed: 0, distance: 0, year: 2554, crossed: false, started: false });

/** Hold-to-warp physics: accelerate while held, coast at ≥ 0.25 after release, never backwards. */
export function stepWarp(state, dt, holding, { reducedMotion = false } = {}) {
  const d = Math.min(0.1, Math.max(0, dt));
  const started = state.started || holding;
  let speed = state.speed;
  if (holding) speed += (1 - speed) * (1 - Math.exp(-d / TAU_UP));
  else if (started) speed += (FLOOR - speed) * (1 - Math.exp(-d / TAU_DOWN));
  if (started) speed = Math.max(speed, holding ? speed : FLOOR);
  // start fast enough that the first press feels responsive
  if (holding && speed < 0.35) speed = 0.35;
  const rate = RATE * (reducedMotion ? 2 : 1);
  const distance = Math.min(MAX, state.distance + speed * rate * d);
  const year = 2554 + Math.floor(distance);
  return { speed, distance, year, crossed: Math.floor(distance) !== Math.floor(state.distance), started };
}
