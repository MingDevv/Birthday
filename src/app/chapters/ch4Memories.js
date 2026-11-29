import * as THREE from 'three';
import { computeLayout, skyShape, SKY_CAM_Z } from './skyLayout.js';
import { MEMORIES, PIG_TEXT, CAT_LINES, MEMORY_OBJECTS, PIG_OBJECT } from '../content.js';
import { ensureTilt } from './ch3Sky.js';
import { tweenValue, toScreen, onPointer, wait } from './util.js';
import { createStardust } from '../stardust/stardust.js';
import { buildObject, OBJECT_TEXT, OBJECT_VIEW } from '../stardust/objects3d.js';
import { rasterizeText, pointsFromAlphaMask } from '../stardust/textPoints.js';
import { gauss } from '../stardust/rng.js';

const shortSide = () => Math.min(innerWidth, innerHeight);
const SCULPT_COUNTS = { low: 9000, medium: 15000, high: 22000, ultra: 22000 };
const SCULPT_DEPTH = 3;          // world z of the sculpture (camera sits at SKY_CAM_Z)
const SCULPT_RADIUS = 1.25;      // builders fit inside this radius
const SWAY = 0.55;               // idle: sways ±SWAY rad around facing the screen, so words stay readable

/** Rasterised text points for the objects that carry a word or number. */
const textCache = new Map();
async function objectText(name, n, rng) {
  const t = OBJECT_TEXT[name];
  if (!t) return null;
  if (textCache.has(name)) return textCache.get(name);
  try { await document.fonts.load('700 160px Mali'); } catch { /* fallback font is fine */ }
  const r = rasterizeText(t, { font: '700 160px Mali' });
  const pts = pointsFromAlphaMask(r.alpha, r.w, r.h, Math.max(3000, Math.floor(n * 0.6)), rng);
  textCache.set(name, pts);
  return pts;
}

/** Shape with every point clustered at `local` — the star the sculpture bursts out of / returns to. */
function burstAt(n, rng, local, spread = 0.06) {
  const s = { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
  for (let i = 0; i < n; i++) {
    s.positions[i * 3] = local.x + gauss(rng) * spread;
    s.positions[i * 3 + 1] = local.y + gauss(rng) * spread;
    s.positions[i * 3 + 2] = local.z + gauss(rng) * spread;
    s.colors.set([1, 0.92, 0.85], i * 3);
    s.sizes[i] = 0.6 + rng() * 0.8;
  }
  return s;
}

export function createChapter4() {
  const cleanups = [];
  let sculpt = null;
  return {
    id: 4,
    async run(ctx) {
      const { stardust, backdrop, ui, cat, sfx, camera, renderer, loop, rng, scene } = ctx;
      if (!cat.visible) cat.enter();
      backdrop.setMood('sky', { duration: 1 });
      ensureTilt(ctx);
      if (ctx.baseGain == null) ctx.baseGain = stardust.uniforms.uGain.value;
      stardust.uniforms.uGain.value = ctx.baseGain * 1.15;
      stardust.uniforms.uOpacity.value = 1;
      camera.position.set(0, 0, SKY_CAM_Z); camera.lookAt(0, 0, 0); camera.fov = 50; camera.updateProjectionMatrix();
      stardust.object.position.set(0, 0, 0); stardust.object.rotation.set(0, 0, 0); stardust.object.scale.setScalar(1);
      let layout = computeLayout(camera);
      const completed = [];
      const showPig = ctx.pigEnabled;
      await stardust.morphTo(skyShape(stardust.count, rng, layout, { showPig }), { duration: 1.5 });

      // the sculpture is its own particle system so it can spin without moving the sky
      const sculptCount = SCULPT_COUNTS[ctx.tier] || SCULPT_COUNTS.medium;
      sculpt = createStardust({ count: sculptCount, rng, pixelRatio: renderer.getPixelRatio() });
      sculpt.uniforms.uGain.value *= 1.25;
      const offSculptTick = loop.onFrame((dt, t) => sculpt.update(dt, t));
      cleanups.push(offSculptTick);

      // rotation / resize: re-lay the sky so every star stays reachable, re-fit the sculpture
      let picking = false;
      let place = null;
      const fitSculpture = () => {
        const hh = Math.tan((camera.fov * Math.PI) / 360) * (SKY_CAM_Z - SCULPT_DEPTH);
        const hw = hh * camera.aspect;
        const portrait = camera.aspect < 1;
        const scale = Math.min(hw * 1.12, hh * (portrait ? 0.62 : 0.6)) / SCULPT_RADIUS;
        place = { scale, pos: new THREE.Vector3(0, hh * (portrait ? 0.24 : 0.16), SCULPT_DEPTH) };
        sculpt.object.scale.setScalar(scale);
        sculpt.object.position.copy(place.pos);
      };
      fitSculpture();
      const onResize = () => requestAnimationFrame(() => {
        fitSculpture();
        if (!picking || Math.abs(layout.aspect - camera.aspect) < 0.01) return;
        layout = computeLayout(camera);
        ctx.skyLayout = layout;
        stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, showPig }), { duration: 0.8, stagger: 0.3, swirl: 0.3 });
        cat.home();
      });
      addEventListener('resize', onResize);
      cleanups.push(() => removeEventListener('resize', onResize));
      const parallax = loop.onFrame(() => { const p = backdrop.parallax; stardust.object.position.set(p.x * 0.12, -p.y * 0.12, 0); });
      cleanups.push(parallax);

      const worldOf = (it) => it.center.clone().add(stardust.object.position);
      const screenOf = (v) => { const [x, y] = toScreen(camera, v.clone().add(stardust.object.position)); return [x, y]; };
      const localOf = (world) => world.clone().sub(place.pos).divideScalar(place.scale).applyEuler(new THREE.Euler(-sculpt.object.rotation.x, 0, 0)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -sculpt.object.rotation.y);
      ctx.qa = ctx.qa || {};
      ctx.qa.clusterScreenPos = (id) => screenOf(layout.byId(id).center);
      ctx.qa.sculpture = sculpt;

      const remaining = () => MEMORIES.length - completed.filter((id) => id !== 'pig').length;
      const dimSky = (to, secs) => tweenValue(loop, { from: stardust.uniforms.uOpacity.value, to, duration: secs, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });
      let spinHintShown = false;

      while (remaining() > 0) {
        // 1. pick a memory star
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
                const reach = it.c.id === 'pig' ? 0.12 : 0.16;
                if (d < reach && d < bestD) { best = it; bestD = d; }
              }
              if (best) { off(); resolve(best); }
            }
          });
          cleanups.push(off);
        });
        picking = false;
        ui.hush();
        cat.leave();
        sfx.whoosh();
        const isPig = item.c.id === 'pig';
        const objName = isPig ? PIG_OBJECT : (MEMORY_OBJECTS[item.c.id] || PIG_OBJECT);

        // 2. stardust bursts out of the star and builds the 3D object
        fitSculpture();
        const tilt = OBJECT_VIEW[objName]?.tiltX ?? 0.08;
        let rotY = -0.9; let rotX = tilt; let vel = 0; let swayT = 0;
        sculpt.object.rotation.set(rotX, rotY, 0);
        const starLocal = localOf(worldOf(item));
        sculpt.set(burstAt(sculptCount, rng, starLocal, 0.04));
        sculpt.uniforms.uOpacity.value = 1;
        scene.add(sculpt.object);
        const text = await objectText(objName, sculptCount, rng);
        const shape = buildObject(objName, sculptCount, rng, text);
        dimSky(0.3, 1.4);
        const built = sculpt.morphTo(shape, { duration: 2.4, stagger: 0.55, swirl: 1.3 });
        sfx.chime();

        // spin by itself; drag to turn it, a short tap moves on
        let drag = null;
        const spin = loop.onFrame((dt, t) => {
          if (!drag) {
            // fling momentum fades, then it drifts back to the nearest front-facing sway
            rotY += vel * dt; vel *= Math.exp(-dt * 2.2);
            swayT += dt;
            const front = Math.round(rotY / (Math.PI * 2)) * Math.PI * 2;
            const target = front + Math.sin(swayT * 0.6) * SWAY;
            rotY += (target - rotY) * Math.min(1, dt * (Math.abs(vel) > 0.5 ? 0.3 : 1.4));
            rotX += (tilt - rotX) * Math.min(1, dt * 0.8);
          }
          sculpt.object.rotation.set(rotX, rotY, 0);
          sculpt.object.position.y = place.pos.y + Math.sin(t * 1.3) * 0.05 * place.scale;
        });
        cleanups.push(spin);
        let tapped = null;
        const tapP = new Promise((r) => { tapped = r; });
        let tapReady = false;
        const offDrag = onPointer(renderer.domElement, {
          down: (e) => { drag = { x: e.clientX, y: e.clientY, t0: performance.now(), lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: 0 }; },
          move: (e) => {
            if (!drag) return;
            const dx = e.clientX - drag.lx; const dy = e.clientY - drag.ly; const now = performance.now();
            drag.moved += Math.abs(dx) + Math.abs(dy);
            rotY += dx * 0.012; rotX = Math.max(-0.6, Math.min(0.6, rotX + dy * 0.008));
            vel = (dx * 0.012) / Math.max(0.016, (now - drag.lt) / 1000);
            vel = Math.max(-6, Math.min(6, vel));
            drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
          },
          up: () => {
            if (!drag) return;
            const isTap = drag.moved < 10 && performance.now() - drag.t0 < 450;
            drag = null;
            if (isTap && tapReady) tapped();
          }
        });
        cleanups.push(offDrag);

        // 3. the words
        await wait(900);
        const panel = ui.panel('memory');
        if (isPig) {
          await ui.write(panel, [PIG_TEXT], { cps: 16, lineClasses: ['quote'] });
        } else {
          const m = MEMORIES.find((x) => x.id === item.c.id);
          await ui.write(panel, [m.title, m.thaiSubtitle, m.quote], { cps: 16, lineClasses: ['title', 'sub', 'quote'] });
        }
        await built;
        await wait(500);
        const tapHint = ui.panel('tap-next');
        tapHint.textContent = spinHintShown ? CAT_LINES.nameTap : `${CAT_LINES.spin} · ${CAT_LINES.nameTap}`;
        spinHintShown = true;
        tapReady = true;
        await tapP;
        offDrag();
        ui.remove(panel); ui.remove(tapHint);
        sfx.whoosh();

        // 4. the object flows back into its star, which now glows pink
        completed.push(item.c.id);
        layout = computeLayout(camera);
        stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, showPig }), { duration: 1.6, stagger: 0.5, swirl: 0.5 });
        dimSky(1, 1.2);
        await sculpt.morphTo(burstAt(sculptCount, rng, localOf(worldOf(layout.byId(item.c.id))), 0.02), { duration: 1.3, stagger: 0.4, swirl: 0.8 });
        await tweenValue(loop, { from: 1, to: 0, duration: 0.3, onUpdate: (v) => { sculpt.uniforms.uOpacity.value = v; } });
        spin();
        scene.remove(sculpt.object);
        cat.enter();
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
    dispose() {
      for (const c of cleanups.splice(0)) c();
      if (sculpt) { sculpt.object.parent?.remove(sculpt.object); sculpt.dispose(); sculpt = null; }
    }
  };
}
