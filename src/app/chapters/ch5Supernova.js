import * as THREE from 'three';
import { scatter, starWithRing } from '../stardust/shapes.js';
import { rasterizeText, pointsFromAlphaMask } from '../stardust/textPoints.js';
import { createSupernova } from '../scene/supernova.js';
import { createStarCore } from '../scene/starCore.js';
import { PLANET, CAT_LINES } from '../content.js';
import { wait, nextTap, tweenValue } from './util.js';

/*
 * The climax: every star collapses into one tiny point, it throbs faster and faster,
 * then a white blast with shockwaves and fireworks — and a crisp new star is born,
 * its name circling it: PLANET.planetName, chosen for her.
 */
export function createChapter5() {
  const cleanups = [];
  let nova = null; let core = null;
  return {
    id: 5,
    async run(ctx) {
      const { stardust, ui, cat, sfx, loop, rng, camera, scene, backdrop, fx, post } = ctx;
      const n = stardust.count; const obj = stardust.object;
      if (!cat.visible) cat.enter();
      backdrop.setMood('space', { duration: 1.6 });
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
      if (ctx.baseGain == null) ctx.baseGain = stardust.uniforms.uGain.value;
      const gain = stardust.uniforms.uGain;
      const size = stardust.uniforms.uSizeMul;

      await document.fonts?.load?.('700 120px Mali')?.catch?.(() => {});
      const t = rasterizeText(PLANET.planetName, { font: '700 120px Mali' });
      const ringText = pointsFromAlphaMask(t.alpha, t.w, t.h, Math.floor(n * 0.45), rng);

      // 1. everything is pulled into one point (dim + small, so it is a point of light, not a blob)
      cat.say(CAT_LINES.novaGather, { ms: 2600 });
      tweenValue(loop, { from: obj.position.x, to: 0, duration: 1.4, onUpdate: (v) => obj.position.set(v, v, 0) });
      tweenValue(loop, { from: gain.value, to: ctx.baseGain * 0.25, duration: 2.2, onUpdate: (v) => { gain.value = v; } });
      tweenValue(loop, { from: size.value, to: 0.45, duration: 2.2, onUpdate: (v) => { size.value = v; } });
      const opa = stardust.uniforms.uOpacity;
      // the dust fades as it arrives, so the crisp star sprite is the point of light
      tweenValue(loop, { from: 1, to: 0, duration: 1.0, onUpdate: (v) => { opa.value = v; } }).catch?.(() => {});
      await wait(1400);
      await stardust.morphTo(scatter(n, rng, 0.06), { duration: 1.0, stagger: 0.3, swirl: 1.2, wave: false });
      obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.scale.setScalar(1);

      // 2. the point throbs faster and faster
      core = createStarCore();
      const coreAt = new THREE.Vector3(0, 0, 0);
      core.object.position.copy(coreAt); core.setSize(0.8); core.setOpacity(1);
      scene.add(core.object);
      cleanups.push(loop.onFrame((dt, time) => core.update(dt, time)));
      cat.say(CAT_LINES.novaSoon, { ms: 2000 });
      sfx.warpRise?.(2.0);
      await tweenValue(loop, { from: 0, to: 1, duration: 2.0, ease: (k) => k * k, onUpdate: (k) => { core.setPulse(k); core.setSize(0.8 + k * 0.6); } });

      // 3. BOOM — white flash, shockwaves, fireworks, a little shake
      nova = createSupernova({ camera, loop });
      scene.add(nova.object);
      sfx.supernova();
      ui.flash({ alpha: ctx.reducedMotion ? 0.3 : 0.9, ms: 1100, reduced: ctx.reducedMotion });
      post?.setStrength?.(1.9);
      const cx = innerWidth / 2; const cy = innerHeight * (camera.aspect < 1 ? 0.4 : 0.45);
      fx?.shockwave(cx, cy, 1.6);
      setTimeout(() => fx?.shockwave(cx, cy, 1.0), 220);
      const bursts = [[0.18, 0.2], [0.82, 0.24], [0.15, 0.62], [0.85, 0.66], [0.5, 0.12]];
      bursts.forEach(([x, y], k) => setTimeout(() => fx?.firework(innerWidth * x, innerHeight * y, { size: 1.1 }), 350 + k * 260));
      const boom = nova.play({ reducedMotion: ctx.reducedMotion, duration: 2.2 });
      core.setPulse(0);

      // 4. the new star: crisp sprite at the centre, its name circling it
      const lift = camera.aspect < 1 ? 0.9 : 0.3;
      tweenValue(loop, { from: 1, to: ctx.fitScale * 0.92, duration: 1.6, onUpdate: (v) => obj.scale.setScalar(v) });
      tweenValue(loop, { from: 0, to: lift, duration: 1.6, onUpdate: (v) => { obj.position.set(0, v, 0); core?.object.position.set(0, v, 0); } });
      tweenValue(loop, { from: 1.4, to: 2.6, duration: 1.6, onUpdate: (v) => core?.setSize(v) });
      tweenValue(loop, { from: gain.value, to: ctx.baseGain * 1.05, duration: 1.2, onUpdate: (v) => { gain.value = v; } });
      tweenValue(loop, { from: 0, to: 1, duration: 0.6, onUpdate: (v) => { opa.value = v; } });
      tweenValue(loop, { from: size.value, to: 1, duration: 1.2, onUpdate: (v) => { size.value = v; } });
      obj.rotation.set(0.12, 0, 0);
      await stardust.morphTo(starWithRing(n, rng, ringText, { coreShare: 0.05 }), { duration: 2.6, stagger: 0.35, swirl: 0.4, wave: false });
      await boom;
      tweenValue(loop, { from: 1.9, to: 1, duration: 1.5, onUpdate: (v) => post?.setStrength?.(v) });
      backdrop.setMood('ending', { duration: 2.5 });
      const spin = loop.onFrame((dt, time) => { obj.rotation.y = Math.sin(time * 0.35) * 0.22; });
      cleanups.push(spin);

      // the name, said out loud by the cat, plus a caption
      const tag = ui.panel('star-tag');
      tag.innerHTML = '<b></b><span></span>';
      tag.querySelector('b').textContent = `✦ ${PLANET.planetName} ✦`;
      tag.querySelector('span').textContent = PLANET.starCaption || '';
      cat.say(CAT_LINES.novaBorn, { ms: 2200 });
      await wait(2300);
      cat.say(CAT_LINES.novaNamed, { ms: 0 });
      await wait(1800);
      const tapHint = ui.panel('tap-next'); tapHint.textContent = CAT_LINES.nameTap;
      await nextTap(ctx.renderer.domElement);
      ui.remove(tapHint); ui.remove(tag); ui.hush();
      const fading = core;
      await tweenValue(loop, { from: 1, to: 0, duration: 0.8, onUpdate: (v) => fading.setOpacity(v) });
    },
    dispose() {
      for (const c of cleanups.splice(0)) c();
      if (nova) { nova.object.parent?.remove(nova.object); nova.dispose(); nova = null; }
      if (core) { core.object.parent?.remove(core.object); core.dispose(); core = null; }
    }
  };
}
