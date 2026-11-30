import * as THREE from 'three';
import { createPasscode, ribbonProgress } from '../logic/passcode.js';
import { giftBox, scatter } from '../stardust/shapes.js';
import { CAT_LINES, UI_TEXT, CHAPTER_TITLES } from '../content.js';
import { wait, toScreen, onPointer, tweenValue } from './util.js';

export function keypad(ctx) {
  const { ui, cat } = ctx;
  return new Promise((resolve) => {
    const pc = createPasscode();
    const panel = ui.panel('keypad');
    panel.innerHTML = '<div class="kp-title"></div><p class="kp-sub">ใส่ <strong></strong><br><span></span></p><div class="kp-dots"></div><div class="kp-msg"></div><div class="kp-grid"></div>';
    panel.querySelector('.kp-title').textContent = UI_TEXT.keypadTitle;
    panel.querySelector('.kp-sub strong').textContent = UI_TEXT.keypadAsk;
    panel.querySelector('.kp-sub span').textContent = UI_TEXT.keypadExample;
    const msg = panel.querySelector('.kp-msg');
    const dots = panel.querySelector('.kp-dots');
    // as many dots as typed (at least 6), so 4- to 8-digit dates all fit
    const paint = (n) => {
      const want = Math.max(6, n);
      while (dots.children.length < want) dots.append(document.createElement('i'));
      while (dots.children.length > want) dots.lastChild.remove();
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i < n));
    };
    paint(0);
    const grid = panel.querySelector('.kp-grid');
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '✓', '0', '⌫']) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = k;
      if (k === '✓') { b.className = 'ok'; b.setAttribute('aria-label', 'ตกลง'); }
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => {
        ctx.sfx.unlock();
        ctx.sfx.startMusic();
        if (k === '⌫') { pc.clear(); paint(0); return; }
        if (k !== '✓') ctx.sfx.yearTick(Number(k));
        const r = k === '✓' ? pc.submit() : pc.enter(k);
        paint(r.length);
        if (r.status === 'ok') { ctx.sfx.chime(); ui.remove(panel); resolve(); }
        else if (r.status === 'wrong') {
          panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
          setTimeout(() => paint(pc.length), 250);
          msg.textContent = r.showHint ? CAT_LINES.hint : CAT_LINES.wrong;
          msg.classList.toggle('hint', r.showHint);
        }
      });
      grid.append(b);
    }
  });
}

export function createChapter1() {
  const cleanups = [];
  return {
    id: 1,
    async run(ctx) {
      const { stardust, backdrop, ui, cat, sfx, camera, renderer, loop, progress, flags } = ctx;
      backdrop.setMood('gift', { duration: 0.01 });
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
      const n = stardust.count; const rng = ctx.rng;
      stardust.set(scatter(n, rng, 6));
      stardust.uniforms.uRibbon.value = 0;
      const obj = stardust.object;
      obj.position.set(0, 0.35, 0); obj.rotation.set(0.32, 0.6, 0); obj.scale.setScalar(ctx.fitScale * 0.85);
      cat.enter();

      if (!progress.unlocked && !flags.skipGate) {
        stardust.uniforms.uOpacity.value = 0.4;
        stardust.morphTo(scatter(n, rng, 3.2), { duration: 2 });
        cat.setHomeDrop(0.75);
        await keypad(ctx);
        cat.setHomeDrop(0);
        progress.setUnlocked();
        ui.hush();
        tweenValue(loop, { from: 0.4, to: 1, duration: 1.2, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });
      }

      ui.chapterChip(1, 7, CHAPTER_TITLES[0]);
      cat.say(CAT_LINES.hello, { ms: 0 });
      wait(2000).then(() => cat.say(CAT_LINES.hello2, { ms: 0 }));
      // the gift appears
      await stardust.morphTo(giftBox(n, rng, { lid: 0 }), { duration: 2.2, stagger: 0.5, swirl: 0.8 });
      const spin = loop.onFrame((dt, t) => { obj.rotation.y = 0.6 + Math.sin(t * 0.5) * 0.18; obj.position.y = 0.35 + Math.sin(t * 1.1) * 0.04; });
      cleanups.push(spin);
      await wait(2200);
      cat.say(CAT_LINES.ribbon, { ms: 0 });
      const bow = new THREE.Vector3(0, 0.42, 0).applyMatrix4(obj.matrixWorld);
      const [hx, hy] = toScreen(camera, bow);
      const hintEl = ui.hint(hx, hy);

      // untie the ribbon by dragging (any direction, measured along the first movement)
      await new Promise((resolve) => {
        let path = null; let dir = null; let p = 0; let shown = 0; let musicStarted = false;
        const smooth = loop.onFrame((dt) => {
          shown += (p - shown) * Math.min(1, dt * 6);
          stardust.uniforms.uRibbon.value = shown * 0.6;
        });
        cleanups.push(smooth);
        const off = onPointer(renderer.domElement, {
          down: (e) => {
            if (!musicStarted) { musicStarted = true; sfx.startMusic(); }
            path = [[e.clientX, e.clientY]]; dir = null;
          },
          move: (e) => {
            if (!path) return;
            path.push([e.clientX, e.clientY]);
            const [x0, y0] = path[0];
            if (!dir && Math.hypot(e.clientX - x0, e.clientY - y0) > 12) dir = [e.clientX - x0, e.clientY - y0];
            if (dir) {
              const prev = p;
              p = Math.max(p, ribbonProgress(path, dir, innerHeight));
              if (Math.floor(prev * 5) !== Math.floor(p * 5)) sfx.yearTick(Math.floor(p * 5) + 3);
              if (p >= 1) { off(); smooth(); resolve(); }
            }
          },
          up: () => { path = null; }
        });
        cleanups.push(off);
      });
      ui.remove(hintEl);
      ui.hush();
      sfx.chime();
      await tweenValue(loop, { from: stardust.uniforms.uRibbon.value, to: 1, duration: 0.9, onUpdate: (v) => { stardust.uniforms.uRibbon.value = v; } });

      // lid pops, universe pours out
      await stardust.morphTo(giftBox(n, rng, { lid: 1 }), { duration: 0.8, stagger: 0.15, swirl: 0 });
      await wait(250);
      sfx.whoosh();
      ui.flash({ alpha: 0.3, reduced: ctx.reducedMotion });
      spin();
      tweenValue(loop, { from: obj.scale.x, to: ctx.fitScale * 2.2, duration: 2, onUpdate: (v) => obj.scale.setScalar(v) });
      await stardust.morphTo(scatter(n, rng, 2.6), { duration: 1.8, stagger: 0.6, swirl: 1.4 });
      stardust.uniforms.uRibbon.value = 0;
    },
    dispose() { for (const c of cleanups.splice(0)) c(); }
  };
}
