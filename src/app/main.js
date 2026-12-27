import * as THREE from 'three';
import { getQualityConfig, createFrameGovernor } from '../core/quality.js';
import { parseFlags } from './core/flags.js';
import { createDirector } from './core/director.js';
import { createProgress } from './core/progress.js';
import { createLoop } from './core/loop.js';
import { bindResize, CAMERA_FOV, CAMERA_Z } from './core/viewport.js';
import { applyCssVars } from './theme.js';
import { syncPixelRatio } from './core/pixelRatio.js';
import { createPost } from './core/post.js';
import { makeRng } from './stardust/rng.js';
import { createStardust } from './stardust/stardust.js';
import * as shapes from './stardust/shapes.js';
import { rasterizeText, pointsFromAlphaMask } from './stardust/textPoints.js';
import { createBackdrop } from './scene/backdrop.js';
import { createUi } from './ui/ui.js';
import { createSfx } from './audio/sfx.js';
import { MEMORIES, CAT_LINES, PIG_CONSTELLATION_ENABLED, PLANET as PLANET_TEXT } from './content.js';
import { createCatGuide } from './scene/catGuide.js';
import { createSparkFx } from './scene/sparkFx.js';
import { CONSTELLATIONS } from './data/constellations.js';
import { createChapter1 } from './chapters/ch1Gift.js';
import { createChapter2 } from './chapters/ch2Warp.js';
import { createChapter3 } from './chapters/ch3Sky.js';
import { createChapter4 } from './chapters/ch4Memories.js';
import { createChapter5 } from './chapters/ch5Supernova.js';
import { createChapter6 } from './chapters/ch6Cake.js';
import { createChapter7 } from './chapters/ch7Ending.js';
import { createReplayMenu, shouldShowReplay, CHAPTER_NAMES } from './ending/replayMenu.js';

const TIER_COUNTS = { low: 25000, medium: 50000, high: 100000, ultra: 100000 };

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

async function boot() {
  applyCssVars();
  if (!hasWebGL()) {
    const el = document.createElement('div');
    el.className = 'no-webgl';
    el.textContent = 'เปิดในเบราว์เซอร์ Safari หรือ Chrome นะ';
    document.body.append(el);
    return;
  }
  const flags = parseFlags(location.search);
  const quality = getQualityConfig(flags.tier ? `?quality=${flags.tier}` : '');
  const canvas = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality.pixelRatio);
  renderer.setClearColor(0x120a2e, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, innerWidth / innerHeight, 0.05, 2000);
  camera.position.set(0, 0, CAMERA_Z);

  const ctx = {
    renderer, scene, camera, flags,
    tier: quality.tier,
    particleCount: TIER_COUNTS[quality.tier] || 50000,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    progress: createProgress(),
    uiRoot: document.getElementById('ui'),
    fitScale: 1
  };
  const post = createPost({ renderer, scene, camera, tier: flags.nobloom ? 'low' : quality.tier });
  ctx.post = post;
  bindResize({ renderer, camera, onResize: (w, h, s) => { post.setSize(w, h); ctx.fitScale = s; ctx.onResize?.(w, h, s); } });

  // world (layer 0) through bloom; overlay actors like the cat (layer 1) crisp on a cleared depth buffer
  renderer.autoClear = false;
  const renderAll = () => post.render();
  const loop = createLoop({ renderer, scene, camera, render: () => (ctx.render ? ctx.render() : renderAll()) });
  ctx.loop = loop;
  const governor = createFrameGovernor({ renderer, composer: post, initialConfig: quality, onTierChange: (q) => { ctx.tier = q.tier; syncPixelRatio(ctx); } });
  loop.onFrame((dt) => governor.update(dt));
  if (flags.qa || flags.fps) {
    const times = [];
    window.__qa = Object.assign(window.__qa || {}, { frameTimes: times, ctx });
    loop.onFrame((dt) => { times.push(dt * 1000); if (times.length > 2000) times.shift(); });
  }
  loop.start();

  const chapters = await loadChapters(ctx);
  const director = createDirector({
    chapters, ctx,
    // chapter 1 shows its own chip once the passcode is done
    onChapter: (n, total) => { if (n > 1) ctx.ui?.chapterChip(n, total, CHAPTER_NAMES[n - 1]); }
  });
  ctx.director = director;
  window.__director = flags.qa ? director : undefined;
  await setupCtx(ctx);
  if (flags.demo) return;
  if (shouldShowReplay(ctx.progress, flags)) {
    const menu = createReplayMenu({ root: document.body, onPick: (n) => { ctx.sfx.unlock(); ctx.sfx.startMusic(); menu.hide(); director.start(n); }, onRestart: () => restartFromPasscode(ctx) });
    menu.show();
  } else director.start(flags.ch || 1);
}

/** Finger trail, tap rings, and a shockwave whenever stardust finishes forming a shape. */
function setupSparkles(ctx) {
  const fx = createSparkFx({ camera: ctx.camera, tier: ctx.tier, pixelRatio: ctx.renderer.getPixelRatio() });
  ctx.fx = fx;
  ctx.loop.onFrame((dt) => fx.update(dt));
  let last = null;
  addEventListener('pointerdown', (e) => { fx.tap(e.clientX, e.clientY); last = [e.clientX, e.clientY]; }, true);
  addEventListener('pointermove', (e) => {
    if (!e.buttons && e.pointerType === 'mouse') return;
    if (last && Math.hypot(e.clientX - last[0], e.clientY - last[1]) < 7) return;
    last = [e.clientX, e.clientY];
    fx.trail(e.clientX, e.clientY);
  }, true);
  addEventListener('pointerup', () => { last = null; }, true);
  const sd = ctx.stardust;
  const morph = sd.morphTo.bind(sd);
  const v = new THREE.Vector3();
  sd.morphTo = (shape, opts = {}) => morph(shape, opts).then(() => {
    if ((opts.duration ?? 1.6) < 1.8 || sd.uniforms.uOpacity.value < 0.5 || opts.wave === false) return;
    sd.object.getWorldPosition(v).project(ctx.camera);
    if (Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2 || v.z > 1) return;
    fx.shockwave((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, 0.9);
  });
}

/** Forget this device's progress and reload onto the passcode screen. */
function restartFromPasscode(ctx) {
  ctx.progress.reset();
  location.replace(location.pathname);
}

/** Chapter list. */
async function loadChapters() {
  return [createChapter1(), createChapter2(), createChapter3(), createChapter4(), createChapter5(), createChapter6(), createChapter7()];
}
/** Shared scene objects (stardust, backdrop, ui, cat, sfx). */
async function setupCtx(ctx) {
  ctx.rng = makeRng(16);
  ctx.pigEnabled = PIG_CONSTELLATION_ENABLED;
  const ghosts = { low: 0, medium: 1, high: 2, ultra: 2 }[ctx.tier] ?? 1;
  ctx.stardust = createStardust({ count: ctx.particleCount, rng: ctx.rng, pixelRatio: ctx.renderer.getPixelRatio(), ghosts });
  ctx.scene.add(ctx.stardust.object);
  ctx.loop.onFrame((dt, t) => ctx.stardust.update(dt, t));
  ctx.backdrop = createBackdrop({ tier: ctx.tier, camera: ctx.camera, pixelRatio: ctx.renderer.getPixelRatio() });
  ctx.scene.add(ctx.backdrop.object);
  ctx.loop.onFrame((dt, t) => ctx.backdrop.update(dt, t));
  const mood = new URLSearchParams(location.search).get('mood');
  if (mood) ctx.backdrop.setMood(mood, { duration: 0.01 });
  ctx.ui = createUi(ctx.uiRoot);
  setupSparkles(ctx);
  ctx.sfx = createSfx();
  ctx.ui.muteButton(ctx.sfx);
  // music: (re)start on taps — covers replays from the menu and iOS "interrupted" audio after a lock
  let audioArmed = true;
  const wake = () => { if (audioArmed) ctx.sfx.resume(); };
  document.addEventListener('click', wake, true);
  document.addEventListener('touchend', wake, true);
  document.addEventListener('visibilitychange', () => { audioArmed = true; });
  ctx.scene.add(ctx.camera);
  ctx.cat = createCatGuide({ tier: ctx.tier, ui: ctx.ui, sfx: ctx.sfx, camera: ctx.camera });
  ctx.loop.onFrame((dt, t) => ctx.cat.update(dt, t));
  ctx.renderer.domElement.addEventListener('pointerdown', (e) => {
    ctx.cat.hit((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  });
  const prevResize = ctx.onResize;
  ctx.onResize = (w, h, s) => { prevResize?.(w, h, s); ctx.cat.onResize(); };
  if (ctx.flags.demo === 'drawings') {
    const lines = [];
    CONSTELLATIONS.forEach((c, k) => {
      const ox = (k % 2) * 1.05 - 0.525; const oy = 0.75 - Math.floor(k / 2) * 0.75;
      for (const l of c.drawing) lines.push(l.map(([x, y]) => [ox + x * 0.32, oy + y * 0.32]));
    });
    ctx.stardust.set(shapes.drawing(lines, ctx.stardust.count, ctx.rng, { jitter: 0.004 }));
    ctx.stardust.object.scale.setScalar(ctx.fitScale * 1.6);
  }
  if (ctx.flags.demo === 'cert') {
    const sheet = ctx.ui.panel('cert on');
    const img = document.createElement('img'); img.alt = 'cert'; img.src = 'og-birthday.png'; sheet.append(img);
  }
  if (ctx.flags.demo === 'cat') {
    ctx.backdrop.setMood('sky', { duration: 0.01 });
    ctx.cat.enter().then(() => ctx.cat.say(CAT_LINES.arrive, { ms: 0 }));
  }
  if (ctx.flags.demo === '1') runShapeDemo(ctx);
  if (ctx.flags.demo === 'finale') {
    import('./ending/finale.js').then(({ playFinale }) => playFinale(ctx, { wish: PLANET_TEXT.wishTitle, signature: PLANET_TEXT.signature, bye: CAT_LINES.bye }));
  }
  if (ctx.flags.demo === 'ui') {
    ctx.backdrop.setMood('sky', { duration: 0.01 });
    ctx.ui.say('ลากนิ้วโยงดาวตามที่กะพริบ', { ms: 0 });
    ctx.ui.hold({ label: 'กดค้างเพื่อวาร์ป', duration: 1.5 });
    const m = MEMORIES[0];
    const panel = ctx.ui.panel();
    ctx.ui.write(panel, [m.title, m.thaiSubtitle, m.quote], { cps: 400 }).then(() => {
      const rows = panel.querySelectorAll('.line'); rows[0].classList.add('title'); rows[1].classList.add('sub'); rows[2].classList.add('quote');
    });
  }
}

async function runShapeDemo(ctx) {
  const n = ctx.stardust.count; const r = ctx.rng;
  await document.fonts.load('700 120px Mali');
  const t = rasterizeText(PLANET_TEXT.planetName);
  const text = pointsFromAlphaMask(t.alpha, t.w, t.h, Math.floor(n * 0.35), r);
  const list = [
    () => shapes.giftBox(n, r, { lid: 0 }), () => shapes.giftBox(n, r, { lid: 1 }), () => shapes.gateRing(n, r),
    () => shapes.galaxy(n, r), () => shapes.cake(n, r, {}), () => shapes.starWithRing(n, r, text),
    () => shapes.drawing([[[-0.6, 0.3], [-0.6, 0.1]], [[0.6, 0.3], [0.6, 0.1]], Array.from({ length: 20 }, (_, i) => [Math.cos(Math.PI + i / 19 * Math.PI) * 0.8, Math.sin(Math.PI + i / 19 * Math.PI) * 0.6 - 0.1])], n, r)
  ];
  ctx.stardust.set(shapes.scatter(n, r, 3));
  const startAt = Number(new URLSearchParams(location.search).get('shape') || -1);
  if (startAt >= 0) { ctx.stardust.set(list[startAt]()); ctx.stardust.object.scale.setScalar(startAt === 3 ? 0.55 : ctx.fitScale); ctx.stardust.object.rotation.set(startAt === 3 ? 0.9 : startAt < 2 ? 0.35 : 0, startAt < 2 ? 0.6 : 0, 0); return; }
  for (let i = 0; ; i = (i + 1) % list.length) {
    ctx.stardust.object.scale.setScalar(i === 3 ? 0.25 : ctx.fitScale);
    await ctx.stardust.morphTo(list[i](), { duration: 2 });
    await new Promise((res) => setTimeout(res, 1200));
  }
}

boot();
