import { cake, scatter } from '../stardust/shapes.js';
import { createBlowDetector, candlesToExtinguish, openMic as realOpenMic } from '../audio/blow.js';
import { PLANET, CAT_LINES, UI_TEXT } from '../content.js';
import { wait, nextTap as realNextTap, tweenValue } from './util.js';
import { makeRng } from '../stardust/rng.js';

const CAKE_SEED = 1613;

const CANDLES = 16;

/** Chapter 6: stardust cake; blow into the mic or hold the button. Dependencies are injectable for tests. */
export function createChapter6({ openMic = realOpenMic, nextTap = realNextTap } = {}) {
  const cleanups = [];
  let mic = null;
  return {
    id: 6,
    async run(ctx) {
      const { stardust, ui, cat, sfx, loop, rng, camera, backdrop } = ctx;
      const n = stardust.count;
      if (cat.visible) cat.leave();
      backdrop.setMood('ending', { duration: 2 });
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
      const obj = stardust.object;
      obj.position.set(0, camera.aspect < 1 ? 0.75 : 0.45, 0); obj.rotation.set(0.42, 0, 0); obj.scale.setScalar(ctx.fitScale * (camera.aspect < 1 ? 0.9 : 0.72));
      stardust.uniforms.uWind.value = 0;
      sfx.duck(true);

      const lit = Array(CANDLES).fill(true);
      await stardust.morphTo(cake(n, makeRng(CAKE_SEED), { candles: CANDLES, lit }), { duration: 2.2, stagger: 0.5, swirl: 1 });
      const title = ui.panel('wish-title');
      ui.write(title, [PLANET.wishTitle], { cps: 20 });
      const note = ui.panel('cake-note');
      note.textContent = CAT_LINES.cake;

      let out = 0; let blowMs = 0; let wind = 0; let finished = false;
      let resolveAll;
      const allOut = new Promise((r) => { resolveAll = r; });
      const setOut = (k) => {
        k = Math.min(CANDLES, k);
        if (k <= out || finished) return;
        for (let i = out; i < k; i++) lit[CANDLES - 1 - ((i * 7) % CANDLES)] = false;
        out = k;
        sfx.candleOut();
        stardust.morphTo(cake(n, makeRng(CAKE_SEED), { candles: CANDLES, lit }), { duration: 0.35, stagger: 0.05, swirl: 0 });
        if (out >= CANDLES) { finished = true; resolveAll(); }
      };

      // fallback first: always visible
      const hold = ui.hold({
        label: UI_TEXT.holdBlow, duration: 1.44,
        onProgress: (p) => setOut(Math.floor(p * CANDLES)),
        onDone: () => setOut(CANDLES)
      });
      cleanups.push(() => hold.dispose());

      // then try the mic (never blocks the fallback)
      if (!ctx.flags.noMic) {
        setTimeout(() => { if (!finished) note.textContent = CAT_LINES.mic; }, 3600);
        openMic(sfx.manager?.ctx).then((m) => {
          if (finished) { m.close(); return; }
          mic = m;
          const det = createBlowDetector();
          const off = loop.onFrame((dt) => {
            if (!mic) return;
            const r = det.feed(mic.rms(), performance.now());
            if (r.blowing) { blowMs += dt * 1000 * r.strength; setOut(candlesToExtinguish(1, blowMs)); }
            wind += ((r.blowing ? r.strength : 0) - wind) * Math.min(1, dt * 8);
          });
          cleanups.push(off);
        }).catch(() => { /* hold button is already there */ });
      }
      cleanups.push(loop.onFrame((dt) => {
        const target = hold.pressed ? 0.6 : 0;
        wind += (Math.max(target, wind) - wind) * Math.min(1, dt * 6);
        wind *= 1 - Math.min(1, dt * 2.5);
        stardust.uniforms.uWind.value = wind;
      }));

      await allOut;
      if (mic) { mic.close(); mic = null; }
      hold.dispose();
      ui.remove(title); ui.remove(note);
      sfx.duck(false);
      await wait(500);

      // pastel fireworks out of the cake
      sfx.fireworks();
      ui.flash({ alpha: 0.25, reduced: ctx.reducedMotion });
      await stardust.morphTo(scatter(n, rng, 2.4), { duration: 1.6, stagger: 0.7, swirl: 1.6 });
      tweenValue(loop, { from: 1, to: 0.4, duration: 1.2, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });
      if (!cat.visible) cat.enter();
      const panel = ui.panel('wish');
      await ui.write(panel, PLANET.wishBody.split('\n'), { cps: 18 });
      await wait(600);
      const tapHint = ui.panel('tap-next'); tapHint.textContent = CAT_LINES.nameTap;
      await nextTap(ctx.renderer.domElement);
      ui.remove(panel); ui.remove(tapHint);
      stardust.uniforms.uOpacity.value = 1;
    },
    dispose() {
      for (const c of cleanups.splice(0)) c();
      if (mic) { mic.close(); mic = null; }
    }
  };
}
