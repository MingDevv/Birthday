// Playwright QA for the v2 redesign. Usage: node scripts/qa-v2.mjs [--only=ch4] [--port=4174]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const only = arg('only', null);
const port = Number(arg('port', 4174));
const base = `http://127.0.0.1:${port}/`;
const out = path.resolve('qa', 'v2');
fs.mkdirSync(out, { recursive: true });

const server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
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

const SCENES = {
  async ch4(browser) {
    for (const vp of ['phone', 'desktop']) {
      const { p, errors } = await page(browser, vp, '?ch=4&skipgate=1&qa=1');
      await delay(3000);
      const c = await p.evaluate(() => window.__qa.ctx.qa.clusterScreenPos(1));
      await p.mouse.click(c[0], c[1]);
      await delay(1800);
      const stars = await p.evaluate(() => window.__qa.ctx.qa.starScreenPositions(1));
      await dragThrough(p, stars);
      await delay(2600);
      await p.mouse.click(10, 10); // finish the writing
      await delay(500);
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
