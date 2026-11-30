import * as THREE from 'three';

/*
 * A crisp newborn star: hot white core, soft pink glow, four long rays + four short diagonal ones.
 * Drawn on a canvas once and shown as two counter-rotating sprites, so it reads as a star (not a blob).
 */
function starTexture(size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const m = size / 2;
  const glow = g.createRadialGradient(m, m, 0, m, m, m);
  glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.06, 'rgba(255,245,250,1)');
  glow.addColorStop(0.16, 'rgba(255,170,215,0.55)'); glow.addColorStop(0.45, 'rgba(190,140,255,0.16)'); glow.addColorStop(1, 'rgba(160,120,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, size, size);
  const ray = (angle, len, width, alpha) => {
    g.save(); g.translate(m, m); g.rotate(angle);
    const grad = g.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`); grad.addColorStop(0.35, `rgba(255,200,230,${alpha * 0.55})`); grad.addColorStop(1, 'rgba(255,180,220,0)');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(0, -width); g.quadraticCurveTo(len * 0.3, -width * 0.25, len, 0); g.quadraticCurveTo(len * 0.3, width * 0.25, 0, width); g.closePath(); g.fill();
    g.restore();
  };
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 4; k++) ray(k * Math.PI / 2, m * 0.98, size * 0.03, 1);
  for (let k = 0; k < 4; k++) ray(Math.PI / 4 + k * Math.PI / 2, m * 0.55, size * 0.02, 0.75);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function createStarCore() {
  const tex = starTexture();
  const mat = () => new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true });
  const a = new THREE.Sprite(mat()); const b = new THREE.Sprite(mat());
  a.renderOrder = b.renderOrder = 8;
  const group = new THREE.Group(); group.add(a, b);
  let base = 1; let pulse = 0; let glow = 1;
  return {
    object: group,
    /** Overall size in world units. */
    setSize(s) { base = s; },
    /** 0..1 — how hard it throbs (used for the build-up before the blast). */
    setPulse(p) { pulse = p; },
    setOpacity(o) { glow = o; },
    update(dt, t) {
      const throb = 1 + Math.sin(t * (6 + pulse * 30)) * 0.12 * pulse + Math.sin(t * 2.1) * 0.04;
      a.scale.setScalar(base * throb); b.scale.setScalar(base * throb * 0.72);
      a.material.rotation = Math.sin(t * 0.4) * 0.15; b.material.rotation = Math.PI / 4 - t * 0.2;
      a.material.opacity = glow; b.material.opacity = glow * 0.55;
    },
    dispose() { tex.dispose(); a.material.dispose(); b.material.dispose(); }
  };
}
