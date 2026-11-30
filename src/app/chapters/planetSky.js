import * as THREE from 'three';
import { createSolarSystem, SOLAR_PLANETS, SYSTEM_RADIUS } from '../scene/solarSystem.js';
import { MEMORY_PLANETS, MEMORIES } from '../content.js';
import { TEXTS } from '../../config/texts.js';
import { toScreen, tweenValue } from './util.js';

const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

/**
 * The solar system of memories in the sky (chapters 3–4): five real planets orbiting a crystal heart,
 * each with a name label. Shared through ctx.planetSky so chapter 4 picks up what chapter 3 placed.
 */
export function ensurePlanetSky(ctx, layout) {
  if (ctx.planetSky) { ctx.planetSky.relayout(layout); return ctx.planetSky; }
  const { scene, loop, ui, tier, camera } = ctx;
  const system = createSolarSystem({ tier });
  scene.add(system.object);

  const entries = MEMORIES.map((m) => {
    const key = MEMORY_PLANETS[m.id] || 'venus';
    const p = system.byKey(key);
    const label = document.createElement('div');
    label.className = 'planet-label';
    label.innerHTML = '<b></b>';
    label.querySelector('b').textContent = SOLAR_PLANETS[key].name;
    ui.layer.append(label);
    return { id: m.id, key, p, label, focused: false, dim: false, visited: false, vis: 0 };
  });
  let alpha = 0; let alphaTo = 0; let labelsOn = false; let scale = 1;
  // "tap this one": a pulsing ring around the planet that is next, and a bouncing tag above it
  let targetId = null;
  const ring = document.createElement('div'); ring.className = 'planet-ring';
  const pointer = document.createElement('div'); pointer.className = 'planet-pointer';
  pointer.innerHTML = '<span></span><i>▼</i>';
  pointer.querySelector('span').textContent = TEXTS.ui.tapPlanet;
  ui.layer.append(ring, pointer);

  const relayout = () => {
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * 10;
    const halfW = halfH * camera.aspect;
        // fit the outer orbit across the width, and its tilted ellipse within the height
    scale = Math.min((halfW * 0.98) / SYSTEM_RADIUS, (halfH * 0.62) / (SYSTEM_RADIUS * Math.cos(system.tilt.rotation.x) + 0.6));
    system.object.scale.setScalar(scale);
    system.object.position.set(0, halfH * (camera.aspect < 1 ? 0.3 : 0.06), 0);
  };
  relayout(layout);

  const worldPos = (en, out = new THREE.Vector3()) => en.p.group.getWorldPosition(out);
  const tmp = new THREE.Vector3();
  const off = loop.onFrame((dt, t) => {
    alpha += (alphaTo - alpha) * Math.min(1, dt * 2.5);
    system.update(dt, t, camera);
    system.setOpacity(alpha * (entries.some((e) => e.focused) ? 0.35 : 1));
    system.object.visible = alpha > 0.01;
    const anyFocus = entries.some((e) => e.focused || e.dim);
    const showTarget = targetId != null && labelsOn && alpha > 0.5 && !anyFocus;
    ring.classList.toggle('on', showTarget); pointer.classList.toggle('on', showTarget);
    for (const e of entries) {
      const locked = targetId != null && e.id !== targetId;
      e.vis += (((e.dim ? 0 : locked ? 0.62 : 1) * alpha) - e.vis) * Math.min(1, dt * 3);
      if (e.focused) e.vis = 1;
      e.p.setFade(e.vis);
      e.p.group.visible = e.vis > 0.02;
      worldPos(e, tmp);
      const [x, y] = toScreen(camera, tmp);
      const r = (e.p.def.r * scale) / Math.max(0.1, camera.position.distanceTo(tmp)) / Math.tan((camera.fov * Math.PI) / 360) * innerHeight * 0.5;
      e.label.style.transform = `translate(${x}px, ${y + r + (e.id === targetId ? 18 : 4)}px) translate(-50%, 0)`;
      e.label.classList.toggle('on', labelsOn && alpha > 0.5 && !e.focused && !e.dim);
      e.label.classList.toggle('visited', e.visited);
      e.label.classList.toggle('locked', locked);
      if (e.id === targetId) {
        const d = Math.max(56, r * 2 + 26);
        ring.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        ring.style.width = ring.style.height = `${d}px`;
        pointer.style.transform = `translate(${x}px, ${y - d / 2 - 6}px) translate(-50%, -100%)`;
      }
    }
  });

  const sky = {
    entries,
    system,
    byId: (id) => entries.find((e) => e.id === id),
    relayout,
    fadeIn() { alphaTo = 1; },
    fadeOut() { alphaTo = 0; },
    showLabels(on) { labelsOn = on; },
    /** Only this planet can be tapped now (null = none highlighted). */
    setTarget(id) { targetId = id; },
    get target() { return targetId; },
    /** Wiggle the "tap this one" tag (after a tap on the wrong planet). */
    nudge() { pointer.classList.remove('nudge'); void pointer.offsetWidth; pointer.classList.add('nudge'); },
    park: (secs) => system.park(secs),
    worldPos: (id) => worldPos(sky.byId(id)),
    screenPos(id) { const [x, y] = toScreen(camera, worldPos(sky.byId(id))); return [x, y]; },
    extentOf: (id) => sky.byId(id).p.extent,
    /** Lift a planet out of its orbit and fly it to `place` ({ pos, scale } in world space). */
    async focus(id, place) {
      const e = sky.byId(id);
      e.focused = true; e.dim = false; e.p.frozen = true;
      scene.attach(e.p.group);                 // keep its world transform
      const p0 = e.p.group.position.clone(); const s0 = e.p.group.scale.x;
      const q0 = e.p.group.quaternion.clone(); const q1 = new THREE.Quaternion();
      await tweenValue(loop, { from: 0, to: 1, duration: 1.3, ease, onUpdate: (k) => {
        e.p.group.position.lerpVectors(p0, place.pos, k);
        e.p.group.scale.setScalar(s0 + (place.scale - s0) * k);
        e.p.group.quaternion.slerpQuaternions(q0, q1, k);
        e.p.setFocus(k);
      } });
    },
    /** Fly it back into its slot on the orbit and re-attach. */
    async unfocus(id) {
      const e = sky.byId(id);
      const g = e.p.group;
      const p0 = g.position.clone(); const s0 = g.scale.x; const q0 = g.quaternion.clone();
      const slot = new THREE.Object3D(); slot.position.set(e.p.def.orbit, 0, 0); e.p.pivot.add(slot);
      const tp = new THREE.Vector3(); const tq = new THREE.Quaternion();
      e.p.frozen = false;
      await tweenValue(loop, { from: 0, to: 1, duration: 1.2, ease, onUpdate: (k) => {
        slot.getWorldPosition(tp); slot.getWorldQuaternion(tq);
        g.position.lerpVectors(p0, tp, k);
        g.scale.setScalar(s0 + (scale - s0) * k);
        g.quaternion.slerpQuaternions(q0, tq, k);
        e.p.spinner.rotation.x *= 0.9; e.p.spinner.rotation.y *= 0.92;
        e.p.setFocus(1 - k);
      } });
      e.p.pivot.remove(slot);
      e.p.pivot.attach(g);
      g.position.set(e.p.def.orbit, 0, 0); g.quaternion.identity(); g.scale.setScalar(1);
      e.p.spinner.rotation.set(0, 0, 0);
      e.focused = false; e.visited = true;
    },
    dispose() {
      off();
      for (const e of entries) e.label.remove();
      ring.remove(); pointer.remove();
      system.object.parent?.remove(system.object);
      for (const e of entries) e.p.group.parent?.remove(e.p.group);
      system.dispose();
      ctx.planetSky = null;
    }
  };
  ctx.planetSky = sky;
  return sky;
}
