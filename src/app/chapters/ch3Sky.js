import * as THREE from 'three';
import { computeLayout, skyShape, SKY_CAM_Z } from './skyLayout.js';
import { createTilt } from '../scene/tilt.js';
import { CAT_LINES } from '../content.js';
import { wait, tweenValue } from './util.js';
import { ensurePlanetSky } from './planetSky.js';

/** Shared tilt (created once, lives until the end). */
export function ensureTilt(ctx) {
  if (ctx.tilt) return ctx.tilt;
  ctx.tilt = createTilt({ element: ctx.renderer.domElement, onChange: (x, y) => ctx.backdrop.setParallax(x, y) });
  // iOS only honours requestPermission inside a click/touchend gesture, not pointerdown
  const once = () => { ctx.renderer.domElement.removeEventListener('click', once); ctx.tilt.requestPermission(); };
  ctx.renderer.domElement.addEventListener('click', once);
  return ctx.tilt;
}

export function createChapter3() {
  const cleanups = [];
  return {
    id: 3,
    async run(ctx) {
      const { stardust, backdrop, cat, camera, loop, rng } = ctx;
      if (!cat.visible) cat.enter();
      backdrop.setMood('sky', { duration: 2.5 });
      stardust.uniforms.uSizeMul.value = 1;
      const base = ctx.baseGain ?? stardust.uniforms.uGain.value;
      ctx.baseGain = base;
      tweenValue(loop, { from: stardust.uniforms.uGain.value, to: base * 1.15, duration: 2, onUpdate: (v) => { stardust.uniforms.uGain.value = v; } });
      stardust.uniforms.uOpacity.value = 1;

      // pull back from the galaxy core into the sky pose while the stars rearrange
      const from = camera.position.clone();
      const to = new THREE.Vector3(0, 0, SKY_CAM_Z);
      const look = new THREE.Vector3();
      const obj = stardust.object;
      const rot0 = obj.rotation.y;
      const layout = computeLayout(camera);
      ctx.skyLayout = layout;
      const morph = stardust.morphTo(skyShape(stardust.count, rng, layout, { showPig: ctx.pigEnabled, planets: true }), { duration: 3, stagger: 0.5, swirl: 1.0 });
      await tweenValue(loop, {
        from: 0, to: 1, duration: 3,
        onUpdate: (k) => {
          camera.position.lerpVectors(from, to, k);
          camera.lookAt(look.set(0, 0, 0));
          obj.rotation.y = rot0 * (1 - k);
        }
      });
      await morph;
      obj.rotation.set(0, 0, 0); obj.position.set(0, 0, 0); obj.scale.setScalar(1);
      const planets = ensurePlanetSky(ctx, layout);
      planets.fadeIn();

      // gentle parallax of the star layer
      ensureTilt(ctx);
      cleanups.push(loop.onFrame(() => { const p = backdrop.parallax; obj.position.set(p.x * 0.12, -p.y * 0.12, 0); }));

      cat.say(CAT_LINES.arrive, { ms: 2600 });
      await wait(2600);
      cat.say(CAT_LINES.tilt, { ms: 3000 });
      await wait(2200);
      planets.showLabels(true);
      cat.say(CAT_LINES.planets, { ms: 2800 });
      await wait(2800);
      cat.say(CAT_LINES.planets2, { ms: 2800 });
      // the planets slide into their own spots and stay there (no more overlapping while you pick)
      await Promise.all([planets.park(2.6), wait(2800)]);
      planets.setTarget(planets.entries[0].id);
      await cat.setHomeDrop(0.6);                     // sit lower so the speech bubble stays under the planets; the ring + tag point
      cat.say(CAT_LINES.start, { ms: 0 });
    },
    dispose() { for (const c of cleanups.splice(0)) c(); }
  };
}
