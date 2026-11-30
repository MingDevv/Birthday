import * as THREE from 'three';

/*
 * Screen-space sparkle effects that ride in front of the camera (layer 0, so they bloom):
 *  - finger trail + tap ring, - shockwave ring when a shape finishes forming, - firework bursts.
 * One GPU particle pool; each particle is integrated in the vertex shader from its birth time.
 */

const DEPTH = 5;
const RAINBOW = ['#ff6fb5', '#ff9ccf', '#c58bff', '#8f7bff', '#7fc8ff', '#9ff0d8', '#ffe08a', '#ffffff'].map((h) => new THREE.Color(h));

const vert = /* glsl */`
uniform float uTime, uPixel;
attribute vec3 aVel; attribute vec3 aCol; attribute vec4 aLife; // birth, life, size, drag
varying vec3 vCol; varying float vA;
void main() {
  float age = uTime - aLife.x;
  float k = clamp(age / aLife.y, 0.0, 1.0);
  float alive = step(0.0, age) * step(age, aLife.y);
  // velocity with exponential drag, plus a little gravity
  float d = aLife.w;
  float travel = d > 0.0 ? (1.0 - exp(-d * age)) / d : age;
  vec3 p = position + aVel * travel + vec3(0.0, -0.35, 0.0) * age * age;
  vCol = aCol;
  vA = alive * (1.0 - k) * (1.0 - k) * (0.7 + 0.3 * sin(age * 30.0 + aLife.x * 50.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = alive * aLife.z * 2.2 * uPixel * (1.0 - 0.45 * k);
}`;
const frag = /* glsl */`
varying vec3 vCol; varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5; float d2 = dot(q, q) * 4.0;
  if (d2 > 1.0) discard;
  vec2 aq = abs(q) * 2.0;
  float star = exp(-d2 * 5.0) * 1.3 + (exp(-aq.y * 18.0) * (1.0 - aq.x) + exp(-aq.x * 18.0) * (1.0 - aq.y)) * 0.8;
  float a = star * vA;
  gl_FragColor = vec4((vCol + exp(-d2 * 40.0) * 0.6) * a, a);
}`;

const ringVert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ringFrag = /* glsl */`
uniform float uK; uniform vec3 uCol; varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float band = exp(-pow((r - uK) * 14.0, 2.0)) + exp(-pow((r - uK * 0.8) * 30.0, 2.0)) * 0.4;
  float a = band * (1.0 - uK) * 1.2;
  gl_FragColor = vec4(uCol * a, a);
}`;

export function createSparkFx({ camera, tier = 'medium', pixelRatio = 1 }) {
  const N = tier === 'low' ? 1500 : 4000;
  const group = new THREE.Group();
  camera.add(group);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3); const vel = new Float32Array(N * 3); const col = new Float32Array(N * 3); const life = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) life[i * 4] = -1000;
  const attr = {
    position: new THREE.BufferAttribute(pos, 3), aVel: new THREE.BufferAttribute(vel, 3),
    aCol: new THREE.BufferAttribute(col, 3), aLife: new THREE.BufferAttribute(life, 4)
  };
  for (const [k, a] of Object.entries(attr)) { a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const uniforms = { uTime: { value: 0 }, uPixel: { value: pixelRatio } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; points.renderOrder = 30;
  group.add(points);
  let head = 0; let dirty = false; let time = 0;

  const half = () => { const h = Math.tan((camera.fov * Math.PI) / 360) * DEPTH; return { h, w: h * camera.aspect }; };
  const toLocal = (sx, sy) => { const { w, h } = half(); return [(sx / innerWidth * 2 - 1) * w, -(sy / innerHeight * 2 - 1) * h]; };

  function spawn(x, y, vx, vy, c, { lifeS = 1.2, size = 10, drag = 2.2, delay = 0 } = {}) {
    const i = head; head = (head + 1) % N;
    pos.set([x, y, -DEPTH], i * 3); vel.set([vx, vy, 0], i * 3); col.set([c.r, c.g, c.b], i * 3);
    life.set([time + delay, lifeS, size, drag], i * 4);
    dirty = true;
  }
  const pick = (cols) => cols[(Math.random() * cols.length) | 0];

  // expanding light rings
  const rings = [];
  function ringAt(x, y, { size = 3, color = '#ffc6e6', dur = 0.9 } = {}) {
    const m = new THREE.ShaderMaterial({ vertexShader: ringVert, fragmentShader: ringFrag, uniforms: { uK: { value: 0 }, uCol: { value: new THREE.Color(color) } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    mesh.position.set(x, y, -DEPTH); mesh.scale.setScalar(size); mesh.renderOrder = 29; mesh.frustumCulled = false;
    group.add(mesh); rings.push({ mesh, t: 0, dur });
  }

  const fx = {
    /** A few rainbow sparks where the finger is. */
    trail(sx, sy, n = 3) {
      const [x, y] = toLocal(sx, sy);
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2; const s = 0.1 + Math.random() * 0.5;
        spawn(x + (Math.random() - 0.5) * 0.05, y + (Math.random() - 0.5) * 0.05, Math.cos(a) * s, Math.sin(a) * s + 0.2, pick(RAINBOW), { lifeS: 0.7 + Math.random() * 0.6, size: 5 + Math.random() * 7, drag: 2.5 });
      }
    },
    /** A ring of sparks + a light ring at a tap. */
    tap(sx, sy) {
      const [x, y] = toLocal(sx, sy);
      const n = 26;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2; const s = 1.4 + Math.random() * 0.4;
        spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, pick(RAINBOW), { lifeS: 0.8, size: 7 + Math.random() * 5, drag: 4 });
      }
      ringAt(x, y, { size: 1.6, dur: 0.6 });
    },
    /** Big shockwave when a shape finishes forming (screen point = its centre). */
    shockwave(sx, sy, scale = 1) {
      const [x, y] = toLocal(sx, sy);
      const n = 90;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + Math.random() * 0.05; const s = (2.6 + Math.random() * 1.2) * scale;
        spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, pick(RAINBOW), { lifeS: 1.1, size: 8 + Math.random() * 8, drag: 2.6 });
      }
      ringAt(x, y, { size: 7 * scale, dur: 1.1 });
      ringAt(x, y, { size: 4.5 * scale, dur: 0.8, color: '#c9b6ff' });
    },
    /** Firework: a peony of sparks in one colour family. */
    firework(sx, sy, { size = 1, colors } = {}) {
      const [x, y] = toLocal(sx, sy);
      const fam = colors || [pick(RAINBOW), pick(RAINBOW), new THREE.Color('#ffffff')];
      const n = 140;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2; const s = (1.2 + Math.random() * 1.8) * size;
        spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, fam[k % fam.length], { lifeS: 1.4 + Math.random() * 0.8, size: 7 + Math.random() * 9, drag: 1.8 });
      }
      ringAt(x, y, { size: 3.5 * size, dur: 0.9, color: '#fff0f8' });
    },
    setPixelRatio(pr) { uniforms.uPixel.value = pr; },
    update(dt) {
      time += dt; uniforms.uTime.value = time;
      if (dirty) { for (const a of Object.values(attr)) a.needsUpdate = true; dirty = false; }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.t += dt;
        const k = Math.min(1, r.t / r.dur);
        r.mesh.material.uniforms.uK.value = 1 - Math.pow(1 - k, 2.2);
        if (k >= 1) { group.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); rings.splice(i, 1); }
      }
    }
  };
  return fx;
}
