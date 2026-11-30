import * as THREE from 'three';
import { createPlanet, PLANETS } from '../scene/planets.js';
import { MEMORY_PLANETS, MEMORIES } from '../content.js';
import { toScreen } from './util.js';

/**
 * The five memory planets sitting in the sky (chapters 3–4), each with a name label.
 * Shared through ctx.planetSky so chapter 4 picks up what chapter 3 placed.
 */
export function ensurePlanetSky(ctx, layout) {
  if (ctx.planetSky) { ctx.planetSky.relayout(layout); return ctx.planetSky; }
  const { scene, loop, ui, tier, stardust } = ctx;
  const segs = tier === 'low' ? 40 : 64;
  const entries = MEMORIES.map((m) => {
    const key = MEMORY_PLANETS[m.id] || 'smile';
    const planet = createPlanet(key, { segments: segs });
    const label = document.createElement('div');
    label.className = 'planet-label';
    label.innerHTML = '<b></b><small></small>';
    label.querySelector('b').textContent = PLANETS[key].name;
    ui.layer.append(label);
    scene.add(planet.group);
    return { id: m.id, key, planet, label, home: new THREE.Vector3(), homeScale: 1, focused: false, visited: false };
  });
  let current = layout;
  let alpha = 0; let alphaTo = 0; let labelsOn = false;

  const relayout = (lay) => {
    current = lay;
    for (const e of entries) {
      const it = lay.byId(e.id);
      e.home.copy(it.center);
      e.homeScale = (lay.L * 0.78) / Math.min(e.planet.extent, 1.6);
      if (!e.focused) { e.planet.group.position.copy(e.home); e.planet.group.scale.setScalar(e.homeScale); }
    }
  };
  relayout(layout);

  const off = loop.onFrame((dt, t) => {
    alpha += (alphaTo - alpha) * Math.min(1, dt * 2.5);
    for (const e of entries) {
      e.planet.update(dt, t);
      // other planets fade right out (not to a muddy dim) while one is in focus
      e.vis = (e.vis ?? 0) + (((e.dim ? 0 : 1) * alpha) - (e.vis ?? 0)) * Math.min(1, dt * 3);
      if (e.focused) e.vis = 1;
      e.planet.group.visible = e.vis > 0.02;
      e.planet.setGlow(e.vis);
      e.planet.setOpacity(e.vis);
      // follow the sky's tilt parallax a little
      if (!e.focused && stardust) e.planet.group.position.copy(e.home).add(stardust.object.position);
      const [x, y] = toScreen(ctx.camera, e.planet.group.position.clone().add(new THREE.Vector3(0, -e.planet.extent * e.homeScale * 0.95, 0)));
      e.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, 0)`;
      e.label.classList.toggle('on', labelsOn && alpha > 0.5 && !e.focused && !e.dim);
      e.label.classList.toggle('visited', e.visited);
    }
  });

  const sky = {
    entries,
    byId: (id) => entries.find((e) => e.id === id),
    relayout,
    get layout() { return current; },
    fadeIn() { alphaTo = 1; },
    fadeOut() { alphaTo = 0; },
    showLabels(on) { labelsOn = on; },
    /** Screen-space centre of a planet (for taps and QA). */
    screenPos(id) { const e = sky.byId(id); const [x, y] = toScreen(ctx.camera, e.planet.group.position); return [x, y]; },
    dispose() {
      off();
      for (const e of entries) { e.planet.group.parent?.remove(e.planet.group); e.planet.dispose(); e.label.remove(); }
      ctx.planetSky = null;
    }
  };
  ctx.planetSky = sky;
  return sky;
}
