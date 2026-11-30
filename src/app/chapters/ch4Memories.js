import * as THREE from 'three';
import { computeLayout, skyShape, SKY_CAM_Z } from './skyLayout.js';
import { MEMORIES, PIG_TEXT, CAT_LINES, PIG_OBJECT } from '../content.js';
import { ensureTilt } from './ch3Sky.js';
import { ensurePlanetSky } from './planetSky.js';
import { tweenValue, toScreen, onPointer, wait } from './util.js';
import { createStardust } from '../stardust/stardust.js';
import { buildObject } from '../stardust/objects3d.js';
import { gauss } from '../stardust/rng.js';

const shortSide = () => Math.min(innerWidth, innerHeight);
const FOCUS_DEPTH = 3;           // world z where a picked planet / the pig floats (camera at SKY_CAM_Z)
const PIG_RADIUS = 1.25;
const PIG_COUNTS = { low: 9000, medium: 15000, high: 22000, ultra: 22000 };
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

function burstAt(n, rng, local, spread = 0.06) {
  const s = { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
  for (let i = 0; i < n; i++) {
    s.positions.set([local.x + gauss(rng) * spread, local.y + gauss(rng) * spread, local.z + gauss(rng) * spread], i * 3);
    s.colors.set([1, 0.92, 0.85], i * 3);
    s.sizes[i] = 0.6 + rng() * 0.8;
  }
  return s;
}

/** Where a focused object sits and how big (half-size `extent` fills the upper screen). */
function focusPlace(camera, extent) {
  const hh = Math.tan((camera.fov * Math.PI) / 360) * (SKY_CAM_Z - FOCUS_DEPTH);
  const hw = hh * camera.aspect;
  const portrait = camera.aspect < 1;
  const scale = Math.min(hw * 0.9, hh * (portrait ? 0.5 : 0.52)) / extent;
  return { scale, pos: new THREE.Vector3(0, hh * (portrait ? 0.24 : 0.16), FOCUS_DEPTH) };
}

/** Drag to turn `target` (rotation y/x); a short tap resolves `onTap` once tapping is allowed. */
function dragSpin(ctx, target, { restX = 0.15 } = {}) {
  const { renderer, loop } = ctx;
  let drag = null; let vel = 0; let tapReady = false; let onTap = null;
  const tap = new Promise((r) => { onTap = r; });
  const offFrame = loop.onFrame((dt) => {
    if (drag) return;
    target.rotation.y += vel * dt; vel *= Math.exp(-dt * 2.2);
    target.rotation.x += (restX - target.rotation.x) * Math.min(1, dt * 1.2);
  });
  const offPtr = onPointer(renderer.domElement, {
    down: (e) => { drag = { t0: performance.now(), lx: e.clientX, ly: e.clientY, lt: performance.now(), moved: 0 }; },
    move: (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.lx; const dy = e.clientY - drag.ly; const now = performance.now();
      drag.moved += Math.abs(dx) + Math.abs(dy);
      target.rotation.y += dx * 0.012;
      target.rotation.x = Math.max(-0.7, Math.min(0.7, target.rotation.x + dy * 0.008));
      vel = Math.max(-6, Math.min(6, (dx * 0.012) / Math.max(0.016, (now - drag.lt) / 1000)));
      drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
    },
    up: () => {
      if (!drag) return;
      const isTap = drag.moved < 10 && performance.now() - drag.t0 < 450;
      drag = null;
      if (isTap && tapReady) onTap();
    }
  });
  return { tap, ready() { tapReady = true; }, dispose() { offFrame(); offPtr(); } };
}

export function createChapter4() {
  const cleanups = [];
  let pig = null; let ctxRef = null;
  return {
    id: 4,
    async run(ctx) {
      ctxRef = ctx;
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
      const sky = ensurePlanetSky(ctx, layout);
      sky.fadeIn(); sky.showLabels(true);
      await stardust.morphTo(skyShape(stardust.count, rng, layout, { showPig, planets: true }), { duration: 1.5 });

      let picking = false;
      const onResize = () => requestAnimationFrame(() => {
        if (Math.abs(layout.aspect - camera.aspect) < 0.01) return;
        layout = computeLayout(camera);
        ctx.skyLayout = layout;
        sky.relayout(layout);
        if (picking) { stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, showPig, planets: true }), { duration: 0.8, stagger: 0.3, swirl: 0.3 }); cat.home(); }
      });
      addEventListener('resize', onResize);
      cleanups.push(() => removeEventListener('resize', onResize));
      const parallax = loop.onFrame(() => { const p = backdrop.parallax; stardust.object.position.set(p.x * 0.12, -p.y * 0.12, 0); });
      cleanups.push(parallax);

      const screenOfSky = (v) => { const [x, y] = toScreen(camera, v.clone().add(stardust.object.position)); return [x, y]; };
      ctx.qa = ctx.qa || {};
      ctx.qa.clusterScreenPos = (id) => (typeof id === 'number' ? sky.screenPos(id) : screenOfSky(layout.byId(id).center));
      const dimSky = (to, secs) => tweenValue(loop, { from: stardust.uniforms.uOpacity.value, to, duration: secs, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });
      const remaining = () => MEMORIES.length - completed.filter((id) => id !== 'pig').length;
      let spinHintShown = false;

      while (remaining() > 0) {
        // 1. pick a planet (or the hidden pig)
        picking = true;
        onResize();
        const pickedId = await new Promise((resolve) => {
          const off = onPointer(renderer.domElement, {
            down: (e) => {
              let best = null; let bestD = Infinity;
              for (const en of sky.entries) {
                if (completed.includes(en.id)) continue;
                const [sx, sy] = sky.screenPos(en.id);
                const d = Math.hypot(e.clientX - sx, e.clientY - sy) / shortSide();
                if (d < 0.15 && d < bestD) { best = en.id; bestD = d; }
              }
              if (showPig && !completed.includes('pig')) {
                const [sx, sy] = screenOfSky(layout.byId('pig').center);
                const d = Math.hypot(e.clientX - sx, e.clientY - sy) / shortSide();
                if (d < 0.1 && d < bestD) { best = 'pig'; bestD = d; }
              }
              if (best != null) { off(); resolve(best); }
            }
          });
          cleanups.push(off);
        });
        picking = false;
        ui.hush();
        cat.leave();
        sfx.whoosh();
        const isPig = pickedId === 'pig';
        dimSky(0.3, 1.2);
        for (const en of sky.entries) en.dim = true;
        let spinner; let bringBack;

        if (isPig) {
          // the hidden pig: stardust bursts out of the constellation into a 3D pig head
          const n = PIG_COUNTS[ctx.tier] || PIG_COUNTS.medium;
          if (!pig) { pig = createStardust({ count: n, rng, pixelRatio: renderer.getPixelRatio() }); pig.uniforms.uGain.value *= 1.25; cleanups.push(loop.onFrame((dt, t) => pig.update(dt, t))); }
          const place = focusPlace(camera, PIG_RADIUS);
          pig.object.position.copy(place.pos); pig.object.scale.setScalar(place.scale); pig.object.rotation.set(0.1, 0, 0);
          const local = screenWorldToLocal(layout.byId('pig').center.clone().add(stardust.object.position), place);
          pig.set(burstAt(n, rng, local, 0.04)); pig.uniforms.uOpacity.value = 1;
          scene.add(pig.object);
          pig.morphTo(buildObject(PIG_OBJECT, n, rng, null), { duration: 2.2, stagger: 0.55, swirl: 1.3 });
          spinner = pig.object;
          bringBack = async () => {
            await pig.morphTo(burstAt(n, rng, local, 0.02), { duration: 1.2, stagger: 0.4, swirl: 0.8 });
            await tweenValue(loop, { from: 1, to: 0, duration: 0.3, onUpdate: (v) => { pig.uniforms.uOpacity.value = v; } });
            scene.remove(pig.object);
          };
        } else {
          // a planet glides from its place in the sky to the front and grows
          const en = sky.byId(pickedId);
          en.focused = true; en.dim = false; en.planet.setGlow(1);
          const g = en.planet.group;
          const place = focusPlace(camera, en.planet.extent);
          const fromPos = g.position.clone(); const fromScale = g.scale.x;
          await tweenValue(loop, { from: 0, to: 1, duration: 1.3, ease, onUpdate: (k) => { g.position.lerpVectors(fromPos, place.pos, k); g.scale.setScalar(fromScale + (place.scale - fromScale) * k); } });
          spinner = en.planet.spinner;
          bringBack = async () => {
            const p0 = g.position.clone(); const s0 = g.scale.x;
            await tweenValue(loop, { from: 0, to: 1, duration: 1.2, ease, onUpdate: (k) => {
              g.position.lerpVectors(p0, en.home.clone().add(stardust.object.position), k); g.scale.setScalar(s0 + (en.homeScale - s0) * k);
              spinner.rotation.y *= 0.9; spinner.rotation.x *= 0.9;
            } });
            spinner.rotation.set(0, 0, 0);
            en.focused = false; en.visited = true;
          };
        }
        sfx.chime();
        const spin = dragSpin(ctx, spinner, { restX: isPig ? 0.1 : 0.12 });
        cleanups.push(() => spin.dispose());

        // 2. the planet's name and meaning on top, the memory below
        let tag = null;
        if (!isPig) {
          const en = sky.byId(pickedId);
          tag = ui.panel('planet-tag');
          tag.innerHTML = '<b></b><span></span>';
          tag.querySelector('b').textContent = `✦ ${en.planet.def.name}`;
          tag.querySelector('span').textContent = en.planet.def.meaning;
        }
        await wait(isPig ? 900 : 200);
        const panel = ui.panel('memory');
        if (isPig) {
          await ui.write(panel, [PIG_TEXT], { cps: 16, lineClasses: ['quote'] });
        } else {
          const m = MEMORIES.find((x) => x.id === pickedId);
          await ui.write(panel, [m.title, m.thaiSubtitle, m.quote], { cps: 16, lineClasses: ['title', 'sub', 'quote'] });
        }
        await wait(700);
        const tapHint = ui.panel('tap-next');
        tapHint.textContent = spinHintShown ? CAT_LINES.nameTap : `${CAT_LINES.spin} · ${CAT_LINES.nameTap}`;
        spinHintShown = true;
        spin.ready();
        await spin.tap;
        spin.dispose();
        ui.remove(panel); ui.remove(tapHint); if (tag) ui.remove(tag);
        sfx.whoosh();

        // 3. back into the sky; visited planets keep a ✓ on their label
        completed.push(pickedId);
        for (const en of sky.entries) en.dim = false;
        if (isPig) stardust.morphTo(skyShape(stardust.count, rng, layout, { completed, showPig, planets: true }), { duration: 1.4, stagger: 0.5, swirl: 0.5 });
        dimSky(1, 1.2);
        await bringBack();
        cat.enter();
        const left = remaining();
        if (left > 0) {
          const next = sky.entries.find((en) => !completed.includes(en.id));
          cat.say(CAT_LINES.next.replace('{n}', String(left)), { ms: 0 });
          cat.pointAt(next.planet.group.position);
        }
      }
      ctx.completedConstellations = completed;
      cat.say(CAT_LINES.allDone, { ms: 2500 });
      sky.showLabels(false);
      sky.fadeOut();
      await wait(1500);
    },
    dispose() {
      for (const c of cleanups.splice(0)) c();
      if (pig) { pig.object.parent?.remove(pig.object); pig.dispose(); pig = null; }
      ctxRef?.planetSky?.dispose();
    }
  };
}

/** World point → local coords of an object placed at `place` with no rotation. */
function screenWorldToLocal(world, place) { return world.sub(place.pos).divideScalar(place.scale); }
