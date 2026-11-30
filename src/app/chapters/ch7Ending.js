import { scatter } from '../stardust/shapes.js';
import { ENDING, PLANET, CAT_LINES } from '../content.js';
import { renderCertificate, certificateFile, saveCertificateFile } from '../ending/certificate.js';
import { wait, nextTap, tweenValue, onPointer } from './util.js';

/** Five slow shooting stars on a 2D overlay; tap each to reveal a wish. */
function shootingStars(ctx, messages) {
  const { ui, loop, renderer, sfx } = ctx;
  const cv = document.createElement('canvas');
  cv.className = 'trace-canvas';
  ui.layer.prepend(cv);
  const g = cv.getContext('2d');
  const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
  fit(); addEventListener('resize', fit);
  let star = null; let index = 0; let waitUntil = 0; let clock = 0;
  const spawn = () => {
    const fromLeft = index % 2 === 0;
    const y0 = innerHeight * (0.12 + Math.random() * 0.25);
    star = { x0: fromLeft ? -40 : innerWidth + 40, y0, x1: fromLeft ? innerWidth + 40 : -40, y1: y0 + innerHeight * 0.22, t: 0, dur: 3.2 };
  };
  const head = () => {
    if (!star) return null;
    const k = star.t / star.dur;
    return [star.x0 + (star.x1 - star.x0) * k, star.y0 + (star.y1 - star.y0) * k];
  };
  ctx.qa = ctx.qa || {}; ctx.qa.shootingStarHead = head;
  return new Promise((resolve) => {
    let card = null;
    const off = loop.onFrame((dt) => {
      clock += dt;
      g.clearRect(0, 0, innerWidth, innerHeight);
      if (!star && clock > waitUntil && index < messages.length) spawn();
      if (!star) return;
      star.t += dt;
      if (star.t > star.dur) { star = null; waitUntil = clock + 0.8; return; }
      const [hx, hy] = head();
      const dx = star.x1 - star.x0; const dy = star.y1 - star.y0; const L = Math.hypot(dx, dy);
      const tx = hx - (dx / L) * 140; const ty = hy - (dy / L) * 140;
      const grad = g.createLinearGradient(tx, ty, hx, hy);
      grad.addColorStop(0, 'rgba(255,184,220,0)'); grad.addColorStop(1, 'rgba(255,240,248,0.95)');
      g.strokeStyle = grad; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx, hy); g.stroke();
      const rg = g.createRadialGradient(hx, hy, 0, hx, hy, 16);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,184,220,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(hx, hy, 16, 0, Math.PI * 2); g.fill();
    });
    const offP = onPointer(renderer.domElement, {
      down: (e) => {
        const h = head();
        if (!h || Math.hypot(e.clientX - h[0], e.clientY - h[1]) > 64) return;
        star = null; sfx.chime();
        if (card) ui.remove(card);
        card = ui.panel('wish-card');
        ui.write(card, [messages[index]], { cps: 22 });
        index += 1; waitUntil = clock + 2.6;
        if (index >= messages.length) {
          setTimeout(() => { off(); offP(); removeEventListener('resize', fit); cv.remove(); if (card) ui.remove(card); resolve(); }, 3200);
        }
      }
    });
  });
}

export function createChapter7() {
  const cleanups = [];
  return {
    id: 7,
    async run(ctx) {
      const { stardust, ui, cat, sfx, loop, rng, camera, backdrop, renderer, progress } = ctx;
      if (!cat.visible) cat.enter();
      backdrop.setMood('ending', { duration: 2 });
      camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0);
      const obj = stardust.object;
      obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); obj.scale.setScalar(ctx.fitScale);
      stardust.morphTo(scatter(stardust.count, rng, 3.4), { duration: 2.4, stagger: 0.6, swirl: 0.8 });
      tweenValue(loop, { from: stardust.uniforms.uOpacity.value, to: 0.3, duration: 2, onUpdate: (v) => { stardust.uniforms.uOpacity.value = v; } });
      // the last screen stays alive after run() resolves, so its drift and button are not in cleanups
      loop.onFrame((dt) => { obj.rotation.y += dt * 0.03; });

      // 1. the letter
      cat.leave();
      const letter = ui.panel('letter');
      await ui.write(letter, [...ENDING.finalMessage.split('\n'), '', PLANET.signature], { cps: 16 });
      await wait(800);
      let hint = ui.panel('tap-next'); hint.textContent = CAT_LINES.nameTap;
      await nextTap(renderer.domElement);
      ui.remove(letter); ui.remove(hint);

      // 2. five shooting stars
      cat.enter();
      cat.say(CAT_LINES.wishes, { ms: 3500 });
      await shootingStars(ctx, ENDING.shootingStarMessages);

      // 3. the secret line, quietly
      cat.leave();
      const dim = ui.panel('dim');
      await wait(900);
      const secret = ui.panel('secret');
      await ui.write(secret, [ENDING.secretMessage], { cps: 7 });
      await wait(2600);
      ui.remove(secret); ui.remove(dim);

      // 4. the star certificate
      const sky = await fetch(`${import.meta.env.BASE_URL}data/birth-sky.json`).then((r) => r.json()).catch(() => ({ stars: [], constellations: [] }));
      const canvas = await renderCertificate({ sky, name: PLANET.planetName, recipient: PLANET.recipientName, signature: PLANET.signature });
      ctx.qa = ctx.qa || {}; ctx.qa.certificate = canvas;
      const sheet = ui.panel('cert');
      const img = document.createElement('img');
      img.alt = `ใบรับรองดาว ${PLANET.planetName}`;
      img.src = canvas.toDataURL('image/png');
      sheet.append(img);
      requestAnimationFrame(() => sheet.classList.add('on'));
      sfx.chime();
      progress.setFinished();
      await wait(1200);
      const file = await certificateFile(canvas);
      ui.button({ label: 'เซฟเป็นวอลเปเปอร์', className: 'save-btn', onClick: () => saveCertificateFile(file) });
      const tip = ui.panel('save-tip'); tip.textContent = 'หรือกดค้างที่รูปเพื่อบันทึก';
      ui.button({ label: '⟲ กลับไปหน้าแรก', className: 'home-btn', onClick: () => { progress.reset(); location.replace(location.pathname); } });
      hint = null;
    },
    dispose() { for (const c of cleanups.splice(0)) c(); }
  };
}
