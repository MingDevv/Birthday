import * as THREE from 'three';

/*
 * Chubby plush/clay cat modelled on Khao Hom's own cat: blue-grey tabby, white muzzle, chin,
 * chest and belly, white paws with pink toe beans, pink nose, yellow-green eyes.
 * Pose: floating sit, front paws on the belly, hind paws up so the beans show.
 * Built in "head radius = 1" units, then scaled down to world size by `scale`.
 */

const GREY = '#8e909c'; const GREY_DARK = '#5d5f6b'; const WHITE = '#f6f3f2'; const PINK = '#ff9fb4'; const BEAN = '#ff8fa6';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* Equirect painting on a three.js SphereGeometry: u = 0.25 faces +z (front), v = 0 bottom → 1 top (canvas y flipped). */
const U_FRONT = 0.25;
function blob(g, w, h, u, v, ru, rv, color, soft = 0.35) {
  const x = u * w; const y = (1 - v) * h;
  const r = Math.max(ru * w, 1);
  const grad = g.createRadialGradient(x, y, r * (1 - soft), x, y, r);
  grad.addColorStop(0, color); grad.addColorStop(1, color + '00');
  g.save(); g.translate(x, y); g.scale(1, (rv * h) / r); g.translate(-x, -y);
  g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.restore();
}
function stroke(g, w, h, pts, width, color) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([u, v], i) => (i ? g.lineTo(u * w, (1 - v) * h) : g.moveTo(u * w, (1 - v) * h))); g.stroke();
}

function headTexture() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = GREY; g.fillRect(0, 0, w, h);
    // white muzzle + chin wrapping the lower front
    blob(g, w, h, U_FRONT, 0.3, 0.11, 0.17, WHITE, 0.3);
    blob(g, w, h, U_FRONT, 0.12, 0.12, 0.14, WHITE, 0.3);
    // tabby "M" on the forehead and stripes on the crown / cheeks
    const SOFT = '#787a87';
    for (const du of [-0.025, 0, 0.025]) stroke(g, w, h, [[U_FRONT + du, 0.8], [U_FRONT + du * 1.3, 0.95]], 6, SOFT);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const u0 = U_FRONT + s * (0.15 + k * 0.02); const v0 = 0.56 - k * 0.08;
      stroke(g, w, h, [[u0, v0], [u0 + s * 0.05, v0 - 0.015]], 5, SOFT);
    }
    for (let k = 0; k < 7; k++) { const u = U_FRONT + 0.5 + (k - 3) * 0.06; stroke(g, w, h, [[u, 0.95], [u + 0.01, 0.55]], 10, GREY_DARK); }
  });
}
function bodyTexture() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = GREY; g.fillRect(0, 0, w, h);
    blob(g, w, h, U_FRONT, 0.45, 0.17, 0.5, WHITE, 0.2); // chest + belly
    blob(g, w, h, U_FRONT, 0.08, 0.2, 0.1, WHITE, 0.4);
    for (let k = 0; k < 9; k++) {
      const u = U_FRONT + 0.5 + (k - 4) * 0.055;
      stroke(g, w, h, [[u, 0.92], [u - 0.012, 0.6], [u + 0.01, 0.3]], 12, GREY_DARK);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const u = U_FRONT + s * (0.2 + k * 0.035); stroke(g, w, h, [[u, 0.75 - k * 0.1], [u + s * 0.05, 0.7 - k * 0.1]], 9, GREY_DARK); }
  });
}
function eyeTexture() {
  // equirect: the canvas centre faces forward once the eye geometry is turned; ±0.25 u = ±90°
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2a1f2e'; g.fillRect(0, 0, w, h);
    const cx = w / 2; const cy = h / 2;
    const iris = g.createLinearGradient(0, cy - h * 0.4, 0, cy + h * 0.4);
    iris.addColorStop(0, '#2b2430'); iris.addColorStop(0.5, '#4f6a3a'); iris.addColorStop(0.85, '#c9dc6a'); iris.addColorStop(1, '#eef3a0');
    g.fillStyle = iris; g.beginPath(); g.ellipse(cx, cy, w * 0.14, h * 0.42, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#17101b'; g.beginPath(); g.ellipse(cx, cy - h * 0.02, w * 0.095, h * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(cx - w * 0.04, cy - h * 0.16, w * 0.05, h * 0.12, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + w * 0.05, cy + h * 0.14, w * 0.022, h * 0.05, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.8; g.beginPath(); g.ellipse(cx + w * 0.02, cy - h * 0.25, w * 0.014, h * 0.032, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
  });
}
function blushTexture() {
  return canvasTex(128, 128, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, 'rgba(255,120,165,0.9)'); grad.addColorStop(0.5, 'rgba(255,130,170,0.5)'); grad.addColorStop(1, 'rgba(255,130,170,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, w);
  });
}

const plush = (opts) => new THREE.MeshPhysicalMaterial({ roughness: 0.82, metalness: 0, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffffff'), ...opts });

export function createClayCat({ scale = 0.25, quality = 'high' } = {}) {
  const seg = quality === 'low' ? 28 : 48;
  const group = new THREE.Group();          // world-scaled root
  const rig = new THREE.Group();            // breathing / bob
  rig.scale.setScalar(scale);
  group.add(rig);
  const disposables = [];
  const keep = (o) => { disposables.push(o); return o; };

  // soft lights that only this layer's standard materials use
  const hemi = new THREE.HemisphereLight('#fff1fa', '#6a4f9a', 1.25);
  const key = new THREE.DirectionalLight('#fff6ee', 1.35); key.position.set(-1.5, 2.5, 3);
  const rim = new THREE.DirectionalLight('#ffb8e6', 1.6); rim.position.set(2, 1, -2);
  // targets live in the cat's own space so the light direction never flips when the camera flies
  key.target.position.set(0, 0, 0); rim.target.position.set(0, 0, 0);
  group.add(hemi, key, rim, key.target, rim.target);

  const headTex = keep(headTexture()); const bodyTex = keep(bodyTexture());
  const furHead = keep(plush({ map: headTex }));
  const furBody = keep(plush({ map: bodyTex }));
  const furGrey = keep(plush({ color: GREY }));
  const furWhite = keep(plush({ color: WHITE }));
  const pinkMat = keep(plush({ color: PINK, roughness: 0.5, sheen: 0.4 }));
  const beanMat = keep(plush({ color: BEAN, roughness: 0.45, sheen: 0.3 }));
  const inkMat = keep(new THREE.MeshBasicMaterial({ color: '#5a3d4f' }));
  const sphere = (r, s = seg) => keep(new THREE.SphereGeometry(r, s, Math.round(s * 0.75)));

  // --- body (chubby pear) ---
  const body = new THREE.Mesh(sphere(1), furBody);
  body.scale.set(0.88, 0.82, 0.8); body.position.set(0, -1.32, -0.05);
  rig.add(body);

  // --- head ---
  const headPivot = new THREE.Group(); headPivot.position.set(0, 0.05, 0.05);
  rig.add(headPivot);
  const head = new THREE.Mesh(sphere(1), furHead);
  head.scale.set(1.22, 1.02, 1.0);
  headPivot.add(head);
  // puffy white cheeks + chin
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(sphere(0.3, 24), furWhite);
    cheek.scale.set(1.15, 0.82, 0.8); cheek.position.set(s * 0.19, -0.34, 0.83);
    headPivot.add(cheek);
  }
  const chin = new THREE.Mesh(sphere(0.18, 20), furWhite); chin.scale.set(1.2, 0.7, 0.8); chin.position.set(0, -0.56, 0.78); headPivot.add(chin);
  // nose
  const nose = new THREE.Mesh(sphere(0.085, 20), pinkMat); nose.scale.set(1.35, 0.85, 0.8); nose.position.set(0, -0.2, 1.07); headPivot.add(nose);
  // mouth ω
  const mouthCurve = new THREE.CatmullRomCurve3([[-0.13, -0.29], [-0.065, -0.36], [0, -0.3], [0.065, -0.36], [0.13, -0.29]].map(([x, y]) => new THREE.Vector3(x, y, 1.12 - Math.abs(x) * 0.18)));
  const mouth = new THREE.Mesh(keep(new THREE.TubeGeometry(mouthCurve, 32, 0.016, 6)), inkMat); headPivot.add(mouth);
  // eyes (big, glossy, yellow-green) — they blink by squashing
  const eyeTex = keep(eyeTexture());
  const eyeMat = keep(new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.15, metalness: 0, emissive: '#221722', emissiveIntensity: 0.15 }));
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Mesh(sphere(0.27, 32), eyeMat);
    e.scale.set(0.95, 1.12, 0.42);
    e.position.set(s * 0.36, 0.0, 0.9);
    e.rotation.y = s * 0.24; e.rotation.x = -0.05;
    // the map's front (u=0.25) faces +z after the default sphere layout; spin so the iris looks forward
    e.geometry = e.geometry.clone(); e.geometry.rotateY(-Math.PI / 2); keep(e.geometry);
    headPivot.add(e);
    return e;
  });
  // blush
  const blushMat = keep(new THREE.MeshBasicMaterial({ map: keep(blushTexture()), transparent: true, depthWrite: false }));
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.42, 0.26)), blushMat);
    b.position.set(s * 0.58, -0.22, 0.86); b.rotation.y = s * 0.58;
    headPivot.add(b);
  }
  // ears: rounded cones, pink inside
  const ears = [-1, 1].map((s) => {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.62, 0.68, 0.0); pivot.rotation.z = -s * 0.42; pivot.rotation.x = -0.1;
    const outer = new THREE.Mesh(keep(new THREE.ConeGeometry(0.34, 0.6, 24, 1)), furGrey);
    outer.position.y = 0.22; outer.scale.z = 0.55;
    const inner = new THREE.Mesh(keep(new THREE.ConeGeometry(0.22, 0.42, 20, 1)), pinkMat);
    inner.position.set(0, 0.18, 0.1); inner.scale.z = 0.35;
    pivot.add(outer, inner);
    headPivot.add(pivot);
    return pivot;
  });
  // whiskers
  const whiskerMat = keep(new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }));
  const wPts = [];
  for (const s of [-1, 1]) for (const k of [-0.5, 0.5]) {
    wPts.push(new THREE.Vector3(s * 0.5, -0.3 + k * 0.05, 0.92), new THREE.Vector3(s * 1.15, -0.26 + k * 0.16, 0.66));
  }
  headPivot.add(new THREE.LineSegments(keep(new THREE.BufferGeometry().setFromPoints(wPts)), whiskerMat));

  // --- front paws hugging the belly ---
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(sphere(0.3, 24), furGrey);
    arm.scale.set(0.8, 1.1, 0.8); arm.position.set(s * 0.52, -1.0, 0.62); arm.rotation.z = s * 0.5;
    const paw = new THREE.Mesh(sphere(0.22, 24), furWhite);
    paw.scale.set(1.1, 0.9, 1); paw.position.set(s * 0.28, -1.32, 0.86);
    rig.add(arm, paw);
  }
  // --- hind paws forward, toe beans facing the viewer ---
  for (const s of [-1, 1]) {
    const thigh = new THREE.Mesh(sphere(0.36, 24), furGrey); thigh.scale.set(0.95, 0.85, 1.1); thigh.position.set(s * 0.55, -1.95, 0.3);
    const foot = new THREE.Mesh(sphere(0.27, 24), furWhite); foot.scale.set(0.95, 1.15, 0.62); foot.position.set(s * 0.5, -1.86, 0.72);
    const pad = new THREE.Mesh(sphere(0.105, 16), beanMat); pad.scale.set(1.25, 0.95, 0.45); pad.position.set(s * 0.5, -1.93, 0.89);
    rig.add(thigh, foot, pad);
    for (let k = 0; k < 4; k++) {
      const a = -0.85 + k * 0.57;
      const toe = new THREE.Mesh(sphere(0.048, 12), beanMat); toe.scale.z = 0.45;
      toe.position.set(s * 0.5 + Math.sin(a) * 0.16, -1.72 + Math.cos(a) * 0.05, 0.86);
      rig.add(toe);
    }
  }
  // --- striped tail curling around ---
  const tailCurve = new THREE.CatmullRomCurve3([[0.6, -2.1, -0.4], [1.3, -1.9, 0.0], [1.45, -1.2, 0.35], [1.2, -0.7, 0.45], [0.95, -0.55, 0.3]].map((p) => new THREE.Vector3(...p)));
  const tailTex = keep(canvasTex(256, 32, (g, w, h) => { g.fillStyle = GREY; g.fillRect(0, 0, w, h); g.fillStyle = GREY_DARK; for (let k = 0; k < 7; k++) g.fillRect(k * 36 + 10, 0, 14, h); }));
  tailTex.wrapS = THREE.RepeatWrapping;
  const tail = new THREE.Mesh(keep(new THREE.TubeGeometry(tailCurve, 48, 0.17, 14)), keep(plush({ map: tailTex })));
  rig.add(tail);

  // centre the model: head centre is the anchor (helmet sits around it)
  let blinkAt = 1.5 + Math.random() * 2; let twitchAt = 2 + Math.random() * 3;
  return {
    group,
    head: headPivot,
    headRadius: scale * 1.18,
    update(dt, t, reduced = false) {
      if (reduced) return;
      rig.scale.y = scale * (1 + Math.sin(t * 1.6) * 0.015);
      headPivot.rotation.z = 0.09 + Math.sin(t * 0.6) * 0.05;
      headPivot.rotation.y = Math.sin(t * 0.37) * 0.12;
      // blink
      let open = 1;
      if (t > blinkAt) { const k = (t - blinkAt) / 0.16; open = k < 1 ? Math.abs(1 - 2 * k) : 1; if (k >= 1) blinkAt = t + 2.5 + Math.random() * 3; }
      for (const e of eyes) e.scale.y = 1.1 * Math.max(0.08, open);
      // ear twitch
      if (t > twitchAt) { const k = (t - twitchAt) / 0.3; ears[1].rotation.z = -0.42 + Math.sin(Math.min(1, k) * Math.PI) * 0.3; if (k >= 1) { ears[1].rotation.z = -0.42; twitchAt = t + 3 + Math.random() * 4; } }
    },
    dispose() { for (const d of disposables) d.dispose?.(); }
  };
}
