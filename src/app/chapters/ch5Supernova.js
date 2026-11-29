import { scatter, starWithRing } from '../stardust/shapes.js';
import { rasterizeText, pointsFromAlphaMask } from '../stardust/textPoints.js';
import { createSupernova } from '../scene/supernova.js';
import { PLANET, CAT_LINES } from '../content.js';
import { wait, nextTap, tweenValue } from './util.js';

export function createChapter5() {
  const cleanups = [];
  let nova = null;
  return {
    id: 5,
    async run(ctx) {
      const { stardust, ui, cat, sfx, loop, rng, camera, scene, backdrop } = ctx;
      const n = stardust.count; const obj = stardust.object;
      if (!cat.visible) cat.enter();
      backdrop.setMood('space', { duration: 1.6 });
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
      if (ctx.baseGain == null) ctx.baseGain = stardust.uniforms.uGain.value;

      // name points prepared while the stars gather
      await document.fonts?.load?.('700 120px Mali')?.catch?.(() => {});
      const t = rasterizeText(PLANET.planetName, { font: '700 120px Mali' });
      const ringText = pointsFromAlphaMask(t.alpha, t.w, t.h, Math.floor(n * 0.35), rng);

      // every constellation rushes to the centre
      tweenValue(loop, { from: obj.position.x, to: 0, duration: 1.4, onUpdate: (v) => obj.position.set(v, v, 0) });
      await stardust.morphTo(scatter(n, rng, 0.25), { duration: 2.2, stagger: 0.5, swirl: 1.8 });
      obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.scale.setScalar(1);
      await wait(250);

      nova = createSupernova({ camera, loop });
      scene.add(nova.object);
      sfx.supernova();
      ui.flash({ alpha: 0.3, ms: 900, reduced: ctx.reducedMotion });
      const boom = nova.play({ reducedMotion: ctx.reducedMotion });
      tweenValue(loop, { from: 1, to: ctx.fitScale * 0.92, duration: 1.6, onUpdate: (v) => obj.scale.setScalar(v) });
      tweenValue(loop, { from: 0, to: camera.aspect < 1 ? 0.9 : 0.3, duration: 1.6, onUpdate: (v) => obj.position.set(0, v, 0) });
      obj.rotation.set(0.12, 0, 0);
      stardust.uniforms.uGain.value = ctx.baseGain * 1.1;
      await stardust.morphTo(starWithRing(n, rng, ringText), { duration: 2.6, stagger: 0.35, swirl: 0.4 });
      await boom;
      backdrop.setMood('ending', { duration: 2.5 });
      const spin = loop.onFrame((dt, time) => { obj.rotation.y = Math.sin(time * 0.35) * 0.22; });
      cleanups.push(spin);
      await wait(2200);
      const tapHint = ui.panel('tap-next'); tapHint.textContent = CAT_LINES.nameTap;
      await nextTap(ctx.renderer.domElement);
      ui.remove(tapHint);
    },
    dispose() {
      for (const c of cleanups.splice(0)) c();
      if (nova) { nova.object.parent?.remove(nova.object); nova.dispose(); nova = null; }
    }
  };
}
