import * as THREE from 'three';
import { computeLayout, skyShape, SKY_CAM_Z } from './skyLayout.js';
import { createTracer } from '../logic/tracer.js';
import { MEMORIES, PIG_TEXT, CAT_LINES } from '../content.js';
import { ensureTilt } from './ch3Sky.js';
import { tweenValue, toScreen, onPointer, wait } from './util.js';

const shortSide = () => Math.min(innerWidth, innerHeight);
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

/** 2D overlay for trace lines and the pulsing next-star ring. */
function createTraceOverlay(layer) {
  const cv = document.createElement('canvas');
  cv.className = 'trace-canvas';
  layer.prepend(cv);
  const g = cv.getContext('2d');
  const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  return {
    draw({ points, finger, next, t }) {
      g.clearRect(0, 0, innerWidth, innerHeight);
      g.lineCap = 'round'; g.lineJoin = 'round';
      const path = finger && points.length ? [...points, finger] : points;
      if (path.length > 1) {
        for (const [w, a] of [[10, 0.18], [5, 0.35], [2.2, 0.95]]) {
          g.strokeStyle = `rgba(255, 184, 220, ${a})`; g.lineWidth = w;
          g.beginPath(); g.moveTo(path[0][0], path[0][1]);
          for (const p of path.slice(1)) g.lineTo(p[0], p[1]);
          g.stroke();
        }
      }
      if (next) {
        const k = (t * 1.2) % 1;
        g.strokeStyle = `rgba(255, 220, 240, ${1 - k})`; g.lineWidth = 2;
        g.beginPath(); g.arc(next[0], next[1], 10 + k * 26, 0, Math.PI * 2); g.stroke();
      }
    },
    clear() { g.clearRect(0, 0, innerWidth, innerHeight); },
    dispose() { removeEventListener('resize', fit); cv.remove(); }
  };
}

export function createChapter4() {
  const cleanups = [];
  return {
    id: 4,
    async run(ctx) {
      const { stardust, backdrop, ui, cat, sfx, camera, renderer, loop, rng } = ctx;
      if (!cat.visible) cat.enter();
      backdrop.setMood('sky', { duration: 1 });
      ensureTilt(ctx);
      if (ctx.baseGain == null) ctx.baseGain = stardust.uniforms.uGain.value;
      stardust.uniforms.uGain.value = ctx.baseGain * 1.15;
      camera.position.set(0, 0, SKY_CAM_Z); camera.lookAt(0, 0, 0); camera.fov = 50; camera.updateProjectionMatrix();
      stardust.object.position.set(0, 0, 0); stardust.object.rotation.set(0, 0, 0); stardust.object.scale.setScalar(1);
      let layout = computeLayout(camera);
      const completed = [];
      const showPig = ctx.pigEnabled;
      if (!ctx.skyLayout || Math.abs(ctx.skyLayout.aspect - camera.aspect) > 0.01) await stardust.morphTo(skyShape(stardust.count, rng, layout, { showPig }), { duration: 1.5 });
      // rotation / resize while choosing: re-lay the sky so every constellation stays reachable
      let picking = false;
      const onResize = () => requestAnimationFrame(() => {
        if (!picking || Math.abs(layout.aspect - camera.aspect) < 0.01) return;
        layout = computeLayout(camera);
        ctx.skyLayout = layout;
        stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, showPig }), { duration: 0.8, stagger: 0.3, swirl: 0.3 });
        cat.home();
      });
      addEventListener('resize', onResize);
      cleanups.push(() => removeEventListener('resize', onResize));
      const overlay = createTraceOverlay(ui.layer);
      cleanups.push(() => overlay.dispose());
      const parallax = loop.onFrame(() => { const p = backdrop.parallax; stardust.object.position.set(p.x * 0.12, -p.y * 0.12, 0); });
      cleanups.push(parallax);

      const screenOf = (v) => { const w = v.clone().add(stardust.object.position); const [x, y] = toScreen(camera, w); return [x, y]; };
      ctx.qa = ctx.qa || {};
      ctx.qa.starScreenPositions = (id) => layout.byId(id).stars.map(screenOf);
      ctx.qa.clusterScreenPos = (id) => screenOf(layout.byId(id).center);

      const camHome = new THREE.Vector3(0, 0, SKY_CAM_Z);
      const flyTo = (pos, secs = 1.2) => {
        const from = camera.position.clone();
        return tweenValue(loop, { from: 0, to: 1, duration: secs, ease, onUpdate: (k) => camera.position.lerpVectors(from, pos, k) });
      };

      const remaining = () => MEMORIES.length - completed.filter((id) => id !== 'pig').length;

      while (remaining() > 0) {
        // 1. pick a constellation
        picking = true;
        onResize();
        const item = await new Promise((resolve) => {
          const off = onPointer(renderer.domElement, {
            down: (e) => {
              let best = null; let bestD = Infinity;
              for (const it of layout.items) {
                if (completed.includes(it.c.id) || (it.c.id === 'pig' && !showPig)) continue;
                const [sx, sy] = screenOf(it.center);
                const d = Math.hypot(e.clientX - sx, e.clientY - sy) / shortSide();
                const reach = it.c.id === 'pig' ? 0.12 : 0.2;
                if (d < reach && d < bestD) { best = it; bestD = d; }
              }
              if (best) { off(); resolve(best); }
            }
          });
          cleanups.push(off);
        });
        picking = false;
        ui.hush();
        sfx.whoosh();
        const isPig = item.c.id === 'pig';

        // 2. zoom in so the drawing fills the upper part of the screen
        const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
        const portrait = camera.aspect < 1;
        const d = item.scale / ((portrait ? 0.78 : 0.48) * tanHalf * Math.min(camera.aspect, 1));
        const lift = (portrait ? 0.2 : 0.3) * d * tanHalf;
        await flyTo(new THREE.Vector3(item.center.x, item.center.y - lift, item.center.z + d));
        cat.say(CAT_LINES.trace, { ms: 0 });

        // 3. trace the stars in order
        const tracer = createTracer({ stars: () => item.stars.map(screenOf).map(([x, y]) => [x / shortSide(), y / shortSide()]) });
        await new Promise((resolve) => {
          const hits = []; let finger = null; let hinted = false;
          const tryHit = (e) => {
            const r = tracer.pointer(e.clientX / shortSide(), e.clientY / shortSide());
            if (r.hit != null) {
              hits.push(r.hit); hinted = false;
              sfx.yearTick(r.hit + 2);
              if (r.done) { offP(); offF(); overlay.clear(); resolve(); }
            }
          };
          const offP = onPointer(renderer.domElement, {
            down: (e) => { finger = [e.clientX, e.clientY]; tryHit(e); },
            move: (e) => { if (!finger) return; finger = [e.clientX, e.clientY]; tryHit(e); },
            up: () => { finger = null; }
          });
          const offF = loop.onFrame((dt, t) => {
            const scr = item.stars.map(screenOf);
            overlay.draw({ points: hits.map((h) => scr[h]), finger: hits.length ? finger : null, next: scr[tracer.next], t });
            if (!hinted && tracer.idleFor() > 6000) {
              hinted = true;
              cat.pointAt(item.stars[tracer.next]);
              cat.say(CAT_LINES.idle, { ms: 2500 });
            }
          });
          cleanups.push(offP, offF);
        });

        // 4. reveal: the sky flows into the drawing, then the words write themselves
        sfx.chime();
        ui.hush();
        cat.leave();
        await stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, focus: item.c.id, showPig }), { duration: 1.8, stagger: 0.6, swirl: 0.9 });
        const panel = ui.panel('memory');
        if (isPig) {
          await ui.write(panel, [PIG_TEXT], { cps: 16, lineClasses: ['quote'] });
        } else {
          const m = MEMORIES.find((x) => x.id === item.c.id);
          await ui.write(panel, [m.title, m.thaiSubtitle, m.quote], { cps: 16, lineClasses: ['title', 'sub', 'quote'] });
        }
        await wait(700);
        const tapHint = ui.panel('tap-next'); tapHint.textContent = CAT_LINES.nameTap;
        await new Promise((r) => { const off = onPointer(renderer.domElement, { down: () => { off(); r(); } }); cleanups.push(off); });
        ui.remove(panel); ui.remove(tapHint);
        ui.hush();
        cat.enter();

        // 5. back to the sky; finished drawings stay as soft lines
        completed.push(item.c.id);
        layout = computeLayout(camera);
        stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, showPig }), { duration: 1.6, stagger: 0.5, swirl: 0.7 });
        await flyTo(camHome, 1.3);
        const left = remaining();
        if (left > 0) {
          const nextItem = layout.items.find((it) => typeof it.c.id === 'number' && !completed.includes(it.c.id));
          cat.say(CAT_LINES.next.replace('{n}', String(left)), { ms: 0 });
          cat.pointAt(nextItem.center);
        }
      }
      ctx.completedConstellations = completed;
      cat.say(CAT_LINES.allDone, { ms: 2500 });
      await wait(1500);
    },
    dispose() { for (const c of cleanups.splice(0)) c(); }
  };
}
