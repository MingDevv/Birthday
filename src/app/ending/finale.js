import { rasterizeText, pointsFromAlphaMask } from '../stardust/textPoints.js';
import { gauss } from '../stardust/rng.js';
import { wait, tweenValue, onPointer } from '../chapters/util.js';

/*
 * The finale: a meteor shower whose stardust lands as her word and a golden "16",
 * then fireworks, the birthday wish, and the cat waving goodbye.
 * After it ends, every tap launches another firework.
 */

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const PINK = hex('#ff9ccf'); const WHITE = hex('#fff4fa'); const GOLD = hex('#ffd37a'); const LILAC = hex('#c9a4ff'); const SKY = hex('#9fd8ff');
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

async function textPts(text, n, rng) {
  try { await document.fonts.load('700 160px Mali'); } catch { /* fallback font */ }
  const r = rasterizeText(text, { font: '700 160px Mali' });
  return pointsFromAlphaMask(r.alpha, r.w, r.h, n, rng);
}

/** A word (the recipient's name) over a golden "16", with a halo of sparkles. Local units, ~[-1.1, 1.1]. */
export async function nameShape(n, rng, name = 'เธอ') {
  const s = { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
  const nName = Math.floor(n * 0.55); const nAge = Math.floor(n * 0.3);
  const a = await textPts(name, nName, rng); const b = await textPts('16', nAge, rng);
  let i = 0;
  const put = (x, y, z, c, size) => { s.positions.set([x, y, z], i * 3); s.colors.set(c, i * 3); s.sizes[i] = size; i++; };
  for (let k = 0; k < nName; k++) {
    const x = a[k * 2] * 1.05; const y = a[k * 2 + 1] * 1.05 + 0.5;
    put(x, y, gauss(rng) * 0.03, mix(PINK, WHITE, 0.35 + rng() * 0.5), 0.8 + rng() * 0.8);
  }
  for (let k = 0; k < nAge; k++) {
    const x = b[k * 2] * 0.5; const y = b[k * 2 + 1] * 0.5 - 0.55;
    put(x, y, gauss(rng) * 0.04, mix(GOLD, WHITE, rng() * 0.35), 0.9 + rng() * 0.9);
  }
  while (i < n) {
    const t = rng() * Math.PI * 2; const r = 1.25 + Math.abs(gauss(rng)) * 0.35;
    const c = [PINK, LILAC, SKY, GOLD, WHITE][(rng() * 5) | 0];
    put(Math.cos(t) * r, Math.sin(t) * r * 0.82 - 0.05, gauss(rng) * 0.2, mix(c, [0, 0, 0], 0.35), 0.5 + Math.pow(rng(), 4) * 2.2);
  }
  return s;
}

/** Points strung along the meteors' path, far up-right, so the morph reads as a shower falling in. */
function showerStart(n, rng) {
  const s = { positions: new Float32Array(n * 3), colors: new Float32Array(n * 3), sizes: new Float32Array(n), tags: new Uint8Array(n) };
  const streaks = 60;
  for (let i = 0; i < n; i++) {
    const k = (rng() * streaks) | 0;
    const ox = 3.5 + ((k * 0.618) % 1) * 6; const oy = 3.8 + ((k * 0.381) % 1) * 4.5;
    const t = rng() * 1.4;            // along the streak, pointing back up-right
    s.positions.set([ox + t * 0.8, oy + t * 0.55, gauss(rng) * 0.4], i * 3);
    s.colors.set(mix(WHITE, PINK, rng() * 0.6), i * 3);
    s.sizes[i] = 0.6 + rng();
  }
  return s;
}

/** 2D meteor streaks over everything for the first seconds. */
function meteorOverlay(ctx, seconds = 3.6) {
  const { ui, loop } = ctx;
  const cv = document.createElement('canvas'); cv.className = 'trace-canvas';
  ui.layer.prepend(cv);
  const g = cv.getContext('2d');
  const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0);
  const meteors = Array.from({ length: 70 }, () => ({
    t0: Math.random() * (seconds - 1), dur: 0.7 + Math.random() * 0.7,
    x: innerWidth * (0.2 + Math.random() * 1.1), y: -40 - Math.random() * innerHeight * 0.3,
    len: 90 + Math.random() * 160, hue: Math.random()
  }));
  let t = 0;
  return new Promise((resolve) => {
    const off = loop.onFrame((dt) => {
      t += dt;
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (const m of meteors) {
        const k = (t - m.t0) / m.dur;
        if (k < 0 || k > 1) continue;
        const dist = k * innerHeight * 1.1;
        const hx = m.x - dist * 0.75; const hy = m.y + dist;
        const tx = hx + m.len * 0.6; const ty = hy - m.len * 0.8;
        const grad = g.createLinearGradient(tx, ty, hx, hy);
        const c = m.hue < 0.5 ? '255,184,220' : m.hue < 0.8 ? '201,164,255' : '159,216,255';
        grad.addColorStop(0, `rgba(${c},0)`); grad.addColorStop(1, `rgba(255,250,252,${0.95 * (1 - k * 0.4)})`);
        g.strokeStyle = grad; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(hx, hy, 2.4, 0, Math.PI * 2); g.fill();
      }
      if (t > seconds) { off(); cv.remove(); resolve(); }
    });
  });
}

export async function playFinale(ctx, { wish, signature, bye, name = 'เธอ' }) {
  const { stardust, backdrop, ui, cat, sfx, loop, rng, renderer, fx } = ctx;
  const obj = stardust.object;
  backdrop.setMood('space', { duration: 1.6 });
  cat.leave();
  await tweenValue(loop, { from: stardust.uniforms.uOpacity.value, to: 0, duration: 1.2, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });

  // 1. meteor shower; the stardust rides in with it and lands as her name
  const n = stardust.count;
  const target = await nameShape(n, rng, name);
  obj.position.set(0, 0.15, 0); obj.rotation.set(0, 0, 0); obj.scale.setScalar(ctx.fitScale * 1.05);
  stardust.set(showerStart(n, rng));
  stardust.uniforms.uOpacity.value = 1;
  sfx.whoosh();
  const shower = meteorOverlay(ctx, 3.8);
  await wait(700);
  const landed = stardust.morphTo(target, { duration: 3.4, stagger: 0.8, swirl: 0.12 });
  await landed;
  sfx.chime();
  const sway = loop.onFrame((dt, t) => { obj.rotation.y = Math.sin(t * 0.6) * 0.18; obj.position.y = 0.15 + Math.sin(t * 1.1) * 0.03; });
  await shower;

  // 2. fireworks around the name
  const spots = [[0.2, 0.18], [0.8, 0.22], [0.5, 0.1], [0.15, 0.62], [0.85, 0.58], [0.35, 0.3], [0.68, 0.36]];
  for (const [x, y] of spots) {
    fx?.firework(innerWidth * x, innerHeight * y, { size: 0.9 + Math.random() * 0.4 });
    sfx.yearTick((Math.random() * 8) | 0);
    await wait(520);
  }

  // 3. the wish, then the cat waves goodbye
  const msg = ui.panel('finale-msg');
  await ui.write(msg, [wish, signature], { cps: 14, lineClasses: ['title', 'sub'] });
  await wait(900);
  cat.setHomeDrop?.(0.7);
  await cat.enter();
  cat.say(bye, { ms: 4000 });   // then the cat slips into its corner so the buttons stay clear
  cat.wave?.();

  // 4. from now on every tap is a firework
  const off = onPointer(renderer.domElement, { down: (e) => { fx?.firework(e.clientX, e.clientY, { size: 0.8 }); sfx.yearTick((Math.random() * 8) | 0); } });
  return () => { off(); sway(); };
}
