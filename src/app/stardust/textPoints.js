/** Sample n points from set pixels of an alpha mask, normalised so the long side spans [-1, 1]. Pure. */
export function pointsFromAlphaMask(alpha, w, h, n, rng) {
  const out = new Float32Array(n * 2);
  const on = [];
  for (let i = 0; i < alpha.length; i++) if (alpha[i] > 127) on.push(i);
  if (!on.length) return out;
  const L = Math.max(w, h);
  for (let i = 0; i < n; i++) {
    const idx = on[(rng() * on.length) | 0];
    const px = idx % w; const py = (idx / w) | 0;
    out[i * 2] = ((px + rng()) / L) * 2 - w / L;
    out[i * 2 + 1] = -(((py + rng()) / L) * 2 - h / L);
  }
  return out;
}

/** Browser only: rasterise text to an alpha mask. */
export function rasterizeText(text, { font = '700 120px Mali', pad = 16 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = font;
  const m = g.measureText(text);
  const asc = Math.ceil(m.actualBoundingBoxAscent || 100);
  const desc = Math.ceil(m.actualBoundingBoxDescent || 30);
  c.width = Math.ceil(m.width) + pad * 2;
  c.height = asc + desc + pad * 2;
  g.font = font;
  g.fillStyle = '#fff';
  g.textBaseline = 'alphabetic';
  g.fillText(text, pad, pad + asc);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const alpha = new Uint8Array(c.width * c.height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  return { alpha, w: c.width, h: c.height };
}
