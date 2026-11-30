import * as THREE from 'three';
import { stepWarp, initialWarp } from '../logic/warp.js';
import { createWarpTunnel } from '../scene/warpTunnel.js';
import { gateRing, galaxy, scatter } from '../stardust/shapes.js';
import { CAT_LINES, UI_TEXT } from '../content.js';
import { wait, tweenValue } from './util.js';

const HUES = [275, 295, 315, 335, 350, 15, 28, 205, 220, 245, 265, 285, 305, 325, 345, 300, 320];

/** Camera path through one spiral arm into the core (galaxy at origin, radius ~6.2, disk in xz). */
const PATH = [
  new THREE.Vector3(0, 30, 70), new THREE.Vector3(10, 14, 32), new THREE.Vector3(7.5, 3.4, 12),
  new THREE.Vector3(4.2, 1.7, 6.2), new THREE.Vector3(1.8, 4.2, 5.2), new THREE.Vector3(0, 6.2, 5.6)
];

export function createChapter2() {
  const cleanups = [];
  let tunnel = null;
  return {
    id: 2,
    async run(ctx) {
      const { stardust, backdrop, ui, cat, sfx, camera, scene, loop, rng, renderer } = ctx;
      const n = stardust.count;
      const obj = stardust.object;
      backdrop.setMood('space', { duration: 2 });
      if (!cat.visible) cat.enter();
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
      obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0);
      tweenValue(loop, { from: obj.scale.x, to: ctx.fitScale * 1.15, duration: 1.8, onUpdate: (v) => obj.scale.setScalar(v) });
      await stardust.morphTo(gateRing(n, rng), { duration: 2, stagger: 0.5, swirl: 1.2 });
      const ringSpin = loop.onFrame((dt) => { obj.rotation.z += dt * 0.25; });
      cleanups.push(ringSpin);

      tunnel = createWarpTunnel({ tier: ctx.tier, pixelRatio: renderer.getPixelRatio() });
      scene.add(tunnel.object);
      cleanups.push(loop.onFrame((dt, t) => tunnel.update(dt, t, camera.aspect)));

      // year counter
      const yearEl = ui.panel('year');
      yearEl.textContent = '2554';
      cat.say(CAT_LINES.warp, { ms: 0 });

      let state = initialWarp();
      let riserPlayed = false;
      const hold = ui.hold({
        label: UI_TEXT.holdWarp, duration: 99,
        onPress: () => { sfx.unlock(); sfx.startMusic(); if (!riserPlayed) { riserPlayed = true; sfx.warpRise(2.6); } ui.hush(); }
      });

      await new Promise((resolve) => {
        const off = loop.onFrame((dt) => {
          state = stepWarp(state, dt, hold.pressed, { reducedMotion: ctx.reducedMotion });
          const s = state.speed;
          tunnel.setSpeed(s);
          tunnel.setOpacity(Math.min(1, state.distance * 1.5 + (state.started ? 0.2 : 0)));
          tunnel.setHue(HUES[Math.min(16, Math.floor(state.distance))]);
          // fly through the gate during the first year, then hide the ring
          const g = Math.min(1, state.distance / 0.9);
          camera.position.z = 10 - g * 10.5;
          stardust.uniforms.uOpacity.value = 1 - Math.min(1, Math.max(0, (state.distance - 0.6) / 0.4));
          camera.fov = 50 + s * 18; camera.updateProjectionMatrix();
          if (state.crossed) {
            yearEl.textContent = String(state.year);
            yearEl.classList.remove('pop'); void yearEl.offsetWidth; yearEl.classList.add('pop');
            sfx.yearTick(Math.floor(state.distance));
            tunnel.flash(ctx.reducedMotion ? 0 : 0.12);
          }
          if (state.distance >= 16) { off(); resolve(); }
        });
        cleanups.push(off);
      });

      hold.dispose();
      ringSpin();
      // exit: soft pink flash, galaxy far away
      sfx.whoosh();
      ui.flash({ alpha: 0.32, ms: 900, reduced: ctx.reducedMotion });
      yearEl.classList.add('final');
      tweenValue(loop, { from: 1, to: 0, duration: 1.2, onUpdate: (v) => tunnel.setOpacity(v) });
      camera.fov = 50; camera.updateProjectionMatrix();
      stardust.set(galaxy(n, rng));
      obj.scale.setScalar(1); obj.rotation.set(0, 0, 0);
      stardust.uniforms.uSizeMul.value = 0.8;
      ctx.baseGain = ctx.baseGain ?? stardust.uniforms.uGain.value;
      stardust.uniforms.uGain.value = ctx.baseGain * 1.7;
      camera.position.copy(PATH[0]); camera.lookAt(0, 0, 0);
      tweenValue(loop, { from: 0, to: 1, duration: 1.4, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });
      setTimeout(() => ui.remove(yearEl), 1600);
      cat.say(CAT_LINES.galaxy, { ms: 2600 });

      // the signature glide into the galaxy
      const curve = new THREE.CatmullRomCurve3(PATH, false, 'centripetal');
      const look = new THREE.Vector3();
      const spin = loop.onFrame((dt) => { obj.rotation.y += dt * 0.035; });
      cleanups.push(spin);
      const glideSecs = ctx.reducedMotion ? 3.5 : 6.5;
      await tweenValue(loop, {
        from: 0, to: 1, duration: glideSecs,
        ease: (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2),
        onUpdate: (k) => {
          camera.position.copy(curve.getPointAt(k));
          look.set(0, 0, 0).lerp(new THREE.Vector3(0, 0.15, 0), k);
          camera.lookAt(look);
        }
      });
      await wait(300);
      scene.remove(tunnel.object);
    },
    dispose() {
      for (const c of cleanups.splice(0)) c();
      if (tunnel) { tunnel.object.parent?.remove(tunnel.object); tunnel.dispose(); tunnel = null; }
    }
  };
}
