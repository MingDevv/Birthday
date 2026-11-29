import * as THREE from 'three';
import { getQualityConfig, createFrameGovernor } from '../core/quality.js';
import { parseFlags } from './core/flags.js';
import { createDirector } from './core/director.js';
import { createProgress } from './core/progress.js';
import { createLoop } from './core/loop.js';
import { bindResize, CAMERA_FOV, CAMERA_Z } from './core/viewport.js';
import { applyCssVars } from './theme.js';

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
  bindResize({ renderer, camera, onResize: (w, h, s) => { ctx.fitScale = s; ctx.onResize?.(w, h, s); } });

  const loop = createLoop({ renderer, scene, camera, render: () => ctx.render ? ctx.render() : renderer.render(scene, camera) });
  ctx.loop = loop;
  const governor = createFrameGovernor({ renderer, composer: { setPixelRatio() {}, setSize() {} }, initialConfig: quality, onTierChange: (q) => { ctx.tier = q.tier; } });
  loop.onFrame((dt) => governor.update(dt));
  if (flags.qa || flags.fps) {
    const times = [];
    window.__qa = Object.assign(window.__qa || {}, { frameTimes: times, ctx });
    loop.onFrame((dt) => { times.push(dt * 1000); if (times.length > 2000) times.shift(); });
  }
  loop.start();

  const chapters = await loadChapters(ctx);
  const director = createDirector({ chapters, ctx });
  ctx.director = director;
  window.__director = flags.qa ? director : undefined;
  await setupCtx(ctx);
  director.start(flags.ch || 1);
}

/** Chapter list — filled in by later tasks. */
async function loadChapters() { return []; }
/** Shared scene objects (stardust, backdrop, ui, cat, sfx) — filled in by later tasks. */
async function setupCtx() {}

boot();
