// Playwright QA for the v2 redesign. Usage: node scripts/qa-v2.mjs [--only=ch4] [--port=4174]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { execSync } from 'node:child_process';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const only = arg('only', null);
const port = Number(arg('port', 4174));
const base = `http://127.0.0.1:${port}/`;
const out = path.resolve('qa', 'v2');
fs.mkdirSync(out, { recursive: true });

// test the production build, like the real site
execSync('npx vite build', { stdio: 'ignore' });
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
async function ready() {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(base)).ok) return; } catch {} await delay(250); }
  throw new Error('vite did not start');
}

const VIEWPORTS = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); };

async function page(browser, vp, query) {
  const p = await browser.newPage({ viewport: VIEWPORTS[vp] });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(base + query);
  return { p, errors };
}

async function dragThrough(p, pts) {
  await p.mouse.move(pts[0][0], pts[0][1]);
  await p.mouse.down();
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]; const [x1, y1] = pts[i];
    for (let s = 1; s <= 8; s++) { await p.mouse.move(x0 + ((x1 - x0) * s) / 8, y0 + ((y1 - y0) * s) / 8); await delay(12); }
  }
  await p.mouse.up();
}

function whiteShare(buf) {
  const { data, width, height } = PNG.sync.read(buf);
  let white = 0;
  for (let i = 0; i < width * height; i++) if (data[i * 4] > 235 && data[i * 4 + 1] > 235 && data[i * 4 + 2] > 235) white++;
  return white / (width * height);
}

async function shot(p, name) {
  const buf = await p.screenshot({ path: path.join(out, `${name}.png`) });
  const w = whiteShare(buf);
  check(`${name}: not washed white`, w < 0.6, `${(w * 100).toFixed(1)}% near-white`);
}

async function medianFrame(p, ms = 5000) {
  await p.evaluate(() => { window.__qa.frameTimes.length = 0; });
  await delay(ms);
  return p.evaluate(() => { const a = window.__qa.frameTimes.slice().sort((x, y) => x - y); return a[a.length >> 1]; });
}

async function holdButton(p, ms) {
  const b = await p.locator('.hold-btn svg').boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down(); await delay(ms); await p.mouse.up();
}

const SCENES = {
  async firstLoad(browser) {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.phone });
    const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    const t0 = Date.now();
    await p.goto(base);
    await p.waitForSelector('.keypad', { timeout: 15000 });
    const ms = Date.now() - t0;
    check('first load (4G): keypad within 3s', ms < 3000, `${ms} ms`);
    await ctx.close();
  },
  async chapters(browser) {
    for (const vp of ['phone', 'desktop']) {
      const run = async (q, wait, name, action) => {
        const { p, errors } = await page(browser, vp, q);
        await delay(wait);
        if (action) await action(p);
        await shot(p, `${name}-${vp}`);
        check(`${name} ${vp}: no console errors`, errors.length === 0, errors.join(' | '));
        await p.close();
      };
      await run('?ch=1&qa=1', 2500, 'ch1-keypad');
      await run('?ch=1&skipgate=1&qa=1', 3500, 'ch1-gift');
      await run('?ch=2&skipgate=1&qa=1', 2800, 'ch2-warp', async (p) => {
        const b = await p.locator('.hold-btn svg').boundingBox();
        await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await delay(2200);
      });
      await run('?ch=2&skipgate=1&qa=1', 2800, 'ch2-galaxy', async (p) => { await holdButton(p, 6000); await delay(6500); });
      await run('?ch=3&skipgate=1&qa=1', 4500, 'ch3-sky');
      await run('?ch=5&skipgate=1&qa=1', 7500, 'ch5-name');
      await run('?ch=6&skipgate=1&nomic=1&qa=1', 3200, 'ch6-cake');
      await run('?ch=7&skipgate=1&qa=1', 4500, 'ch7-letter');
    }
  },
  async certPress(browser) {
    const { p } = await page(browser, 'phone', '?demo=cert&qa=1');
    await p.waitForSelector('.panel.cert img');
    const pe = await p.evaluate(() => getComputedStyle(document.querySelector('.panel.cert img')).pointerEvents);
    check('certificate image accepts long-press (pointer-events auto)', pe === 'auto', pe);
    await p.close();
  },
  async rotate(browser) {
    const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
    await p.goto(base + '?ch=4&skipgate=1&qa=1');
    await delay(3000);
    await p.setViewportSize({ width: 390, height: 844 });
    await delay(1200);
    const pts = await p.evaluate(() => [1, 2, 3, 4, 5].map((id) => window.__qa.ctx.qa.clusterScreenPos(id)));
    const inside = pts.every(([x, y]) => x > 0 && x < 390 && y > 0 && y < 844);
    check('rotate landscape→portrait in ch4: all 5 planets on screen', inside, JSON.stringify(pts.map(([x, y]) => [Math.round(x), Math.round(y)])));
    await p.close();
  },
  async fps(browser) {
    for (const tier of ['high', 'low']) {
      const { p } = await page(browser, 'desktop', `?ch=2&skipgate=1&qa=1&tier=${tier}`);
      await delay(2800);
      const b = await p.locator('.hold-btn svg').boundingBox();
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
      const warp = await medianFrame(p, 4000);
      await p.mouse.up();
      await delay(1500);
      const glide = await medianFrame(p, 4000);
      check(`fps ${tier}: warp median frame ≤ 18ms`, warp <= 18, `${warp?.toFixed(1)} ms`);
      check(`fps ${tier}: galaxy glide median frame ≤ 18ms`, glide <= 18, `${glide?.toFixed(1)} ms`);
      await p.close();
    }
  },
  async ch4(browser) {
    for (const vp of ['phone', 'desktop']) {
      const { p, errors } = await page(browser, vp, '?ch=4&skipgate=1&qa=1');
      await delay(3000);
      const c = await p.evaluate(() => window.__qa.ctx.qa.clusterScreenPos(1));
      await p.mouse.click(c[0], c[1]);
      await delay(1500);
      await p.mouse.click(10, 10); // finish the writing
      await delay(2600);
      const focused = await p.evaluate(() => !!window.__qa.ctx.planetSky?.byId(1)?.focused);
      check(`ch4 ${vp}: planet 1 brought to the front`, focused);
      const text = await p.textContent('.panel.memory').catch(() => '');
      check(`ch4 ${vp}: memory 1 text visible`, text.includes('แพ้รอยยิ้มไอ่หมู'), text.slice(0, 40));
      await p.screenshot({ path: path.join(out, `ch4-memory1-${vp}.png`) });
      check(`ch4 ${vp}: no console errors`, errors.length === 0, errors.join(' | '));
      await p.close();
    }
  }
};

try {
  await ready();
  const browser = await chromium.launch({ args: ['--use-gl=angle'] });
  for (const [name, fn] of Object.entries(SCENES)) if (!only || only === name) await fn(browser);
  await browser.close();
} finally {
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
