import { CERT_TIME, CERT_SITE, lstDeg, raDecToAltAz, stereo, zenith, formatRaDec } from '../logic/skyMath.js';

const W = 1170; const H = 2532;

function bvColor(bv) {
  const t = Math.max(0, Math.min(1, (bv + 0.3) / 2.0));
  const stops = [[170, 200, 255], [235, 240, 255], [255, 244, 228], [255, 214, 165], [255, 180, 130]];
  const f = t * (stops.length - 1); const i = Math.min(stops.length - 2, Math.floor(f)); const k = f - i;
  const c = stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** 1170×2532 wallpaper: the real sky over Chiang Rai at 20:00 on 13 Jan 2011 with ดาวลูกหมู-001 at the zenith. */
export async function renderCertificate({ sky, name, recipient, signature, dateText = '13 มกราคม 2554 · 20:00 · เชียงราย' }) {
  await document.fonts?.load?.('700 80px Mali')?.catch?.(() => {});
  await document.fonts?.load?.('500 40px Mali')?.catch?.(() => {});
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#120a2e'); bg.addColorStop(0.55, '#3a1f6b'); bg.addColorStop(0.88, '#b5649c'); bg.addColorStop(1, '#f3b3c4');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // soft bokeh
  for (let i = 0; i < 14; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * W; const y = (Math.sin(i * 78.233) * 12345.678 % 1 + 1) % 1 * H;
    const r = 40 + (i * 37) % 90;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(255,200,230,0.08)'); rg.addColorStop(1, 'rgba(255,200,230,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const glowText = (text, y, font, color = '#fff4fa', blur = 26) => {
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(255,170,220,0.85)'; g.shadowBlur = blur; g.fillStyle = color;
    g.fillText(text, W / 2, y);
    g.shadowBlur = 0;
  };
  glowText('ใบรับรองดาว', 250, '700 92px Mali');
  glowText(`มอบให้ ${recipient}`, 340, '500 44px Mali', '#ffe3f0', 14);

  // the sky disc
  const cx = W / 2; const cy = 1060; const R = 470;
  const disc = g.createRadialGradient(cx, cy, 0, cx, cy, R);
  disc.addColorStop(0, 'rgba(20,10,50,0.92)'); disc.addColorStop(1, 'rgba(40,20,80,0.92)');
  g.fillStyle = disc; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,184,220,0.55)'; g.lineWidth = 3; g.stroke();
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();

  const lst = lstDeg(CERT_TIME, CERT_SITE.lon);
  const proj = (ra, dec) => {
    const { alt, az } = raDecToAltAz(ra, dec, CERT_SITE.lat, lst);
    if (alt < -2) return null;
    const [x, y] = stereo(alt, az);
    return [cx + x * R, cy - y * R];
  };
  // constellation lines (faint)
  g.strokeStyle = 'rgba(201,182,255,0.22)'; g.lineWidth = 1.6;
  for (const c of sky.constellations || []) {
    for (const line of c.lines) {
      g.beginPath(); let started = false;
      for (const [ra, dec] of line) {
        const p = proj(ra, dec);
        if (!p) { started = false; continue; }
        if (!started) { g.moveTo(p[0], p[1]); started = true; } else g.lineTo(p[0], p[1]);
      }
      g.stroke();
    }
  }
  // stars
  const st = sky.stars;
  for (let i = 0; i < st.length; i += 4) {
    const p = proj(st[i], st[i + 1]);
    if (!p) continue;
    const mag = st[i + 2];
    const r = Math.max(0.9, 4.2 - mag * 0.62);
    g.fillStyle = bvColor(st[i + 3]);
    g.globalAlpha = Math.max(0.35, Math.min(1, 1.25 - mag * 0.14));
    g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // moon at 20:00
  const moon = sky.hourly?.[2]?.moon;
  if (moon) {
    const p = proj(moon.ra, moon.dec);
    if (p) {
      const mg = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], 60);
      mg.addColorStop(0, 'rgba(255,244,228,0.9)'); mg.addColorStop(0.35, 'rgba(255,244,228,0.5)'); mg.addColorStop(1, 'rgba(255,244,228,0)');
      g.fillStyle = mg; g.fillRect(p[0] - 60, p[1] - 60, 120, 120);
    }
  }
  g.restore();

  // ดาวลูกหมู-001 at the zenith
  const zg = g.createRadialGradient(cx, cy, 0, cx, cy, 90);
  zg.addColorStop(0, 'rgba(255,255,255,1)'); zg.addColorStop(0.18, 'rgba(255,190,225,0.9)'); zg.addColorStop(1, 'rgba(255,156,207,0)');
  g.fillStyle = zg; g.fillRect(cx - 90, cy - 90, 180, 180);
  g.strokeStyle = 'rgba(255,220,240,0.9)'; g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.stroke();
  g.font = '500 30px Mali'; g.fillStyle = '#ffe3f0'; g.textAlign = 'left';
  g.fillText(name, cx + 46, cy - 40);
  // compass
  g.font = '500 30px Mali'; g.fillStyle = 'rgba(255,227,240,0.75)'; g.textAlign = 'center';
  g.fillText('เหนือ', cx, cy - R - 22); g.fillText('ใต้', cx, cy + R + 46);

  const { raDeg, decDeg } = zenith();
  glowText(name, 1760, '700 104px Mali');
  glowText(dateText, 1860, '500 42px Mali', '#ffe3f0', 12);
  glowText(formatRaDec(raDeg, decDeg), 1930, '500 36px Mali', 'rgba(255,227,240,0.85)', 10);
  glowText('ดาวที่อยู่ตรงเหนือหัวเชียงราย คืนวันที่เธอเกิด', 2040, '500 38px Mali', '#fff4fa', 12);
  glowText(signature, 2330, '500 34px Mali', 'rgba(58,31,107,0.85)', 0);
  return cv;
}

/** Build the PNG file once, ahead of the tap. */
export function certificateFile(canvas, filename = 'ดาวลูกหมู-001.png') {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(new File([blob], filename, { type: 'image/png' })), 'image/png'));
}

/**
 * Call straight from the click handler: share() runs synchronously so iOS keeps the user gesture.
 * Cancelling the sheet is respected (no surprise download). Without share support, download instead.
 */
export function saveCertificateFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    return navigator.share({ files: [file], title: file.name }).then(() => 'shared', (err) => (err?.name === 'AbortError' ? 'cancelled' : download(file)));
  }
  return Promise.resolve(download(file));
}

function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}
