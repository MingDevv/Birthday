import * as THREE from 'three';
import { makeRng, gauss } from '../stardust/rng.js';

const MOODS = {
  gift:   { glow: 1.0, neb: 0.55, bokeh: 1.0, dark: 0.0 },
  space:  { glow: 0.0, neb: 0.25, bokeh: 0.0, dark: 0.85 },
  sky:    { glow: 0.45, neb: 0.9, bokeh: 0.35, dark: 0.35 },
  ending: { glow: 0.35, neb: 0.65, bokeh: 0.5, dark: 0.45 }
};

const quadVert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;
const quadFrag = /* glsl */`
vec3 toDisplay(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
uniform float uTime, uGlow, uNeb, uBokeh, uDark, uAspect;
uniform vec2 uPar;
uniform vec3 uC0, uC1, uC2, uC3;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 uv = vUv + uPar * 0.025;
  float y = 1.0 - uv.y;               // 0 top → 1 bottom
  vec3 col = mix(uC0, uC1, smoothstep(0.0, 0.62, y));
  col = mix(col, uC2, smoothstep(0.5, 0.92, y) * uGlow);
  col = mix(col, uC3, smoothstep(0.86, 1.0, y) * uGlow);
  vec2 p = vec2(uv.x * uAspect, uv.y) * 2.2 + vec2(uTime * 0.012, 0.0);
  float n = noise(p) * 0.6 + noise(p * 2.3 + 7.1) * 0.4;
  col += (vec3(0.55, 0.32, 0.75) * smoothstep(0.45, 0.95, n) * 0.22 + vec3(0.9, 0.45, 0.7) * smoothstep(0.7, 1.0, n) * 0.12) * uNeb;
  if (uBokeh > 0.01) {
    for (int i = 0; i < 10; i++) {
      float fi = float(i);
      vec2 c = vec2(fract(hash(vec2(fi, 1.3)) + uPar.x * 0.04 * (0.5 + hash(vec2(fi, 9.0)))),
                    fract(hash(vec2(fi, 4.7)) + uTime * (0.006 + 0.01 * hash(vec2(fi, 2.0)))));
      float r = 0.03 + 0.07 * hash(vec2(fi, 8.1));
      vec2 d = (uv - c) * vec2(uAspect, 1.0);
      float b = smoothstep(r, r * 0.2, length(d));
      col += vec3(1.0, 0.7, 0.85) * b * 0.05 * uBokeh;
    }
  }
  col *= 1.0 - uDark * 0.75;
  gl_FragColor = vec4(col, 1.0);
  gl_FragColor.rgb = toDisplay(gl_FragColor.rgb); // display-space, same with or without bloom
}
`;

const starVert = /* glsl */`
uniform float uTime, uPixel;
attribute float aSize, aSeed;
attribute vec3 aCol;
varying vec3 vCol; varying float vA;
void main() {
  vCol = aCol;
  vA = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed * 2.5) + aSeed * 60.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixel;
}
`;
const starFrag = /* glsl */`
vec3 toDisplay(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
uniform float uOpacity;
varying vec3 vCol; varying float vA;
void main() {
  float d2 = dot(gl_PointCoord - 0.5, gl_PointCoord - 0.5) * 4.0;
  if (d2 > 1.0) discard;
  float a = exp(-d2 * 5.0) * vA * uOpacity;
  gl_FragColor = vec4(vCol * a, a);
  gl_FragColor.rgb = toDisplay(gl_FragColor.rgb); // display-space, same with or without bloom
}
`;

const hex = (h) => new THREE.Color(h);

export function createBackdrop({ tier = 'medium', camera, pixelRatio = 1 }) {
  const group = new THREE.Group();
  const quadU = {
    uTime: { value: 0 }, uGlow: { value: 1 }, uNeb: { value: 0.5 }, uBokeh: { value: 1 }, uDark: { value: 0 },
    uAspect: { value: 1 }, uPar: { value: new THREE.Vector2() },
    uC0: { value: hex('#120a2e') }, uC1: { value: hex('#3a1f6b') }, uC2: { value: hex('#b5649c') }, uC3: { value: hex('#f3b3c4') }
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: quadFrag, uniforms: quadU, depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  quad.renderOrder = -10;
  group.add(quad);

  const count = { low: 1500, medium: 2500, high: 4000, ultra: 4000 }[tier] || 2500;
  const rng = makeRng(7);
  const pos = new Float32Array(count * 3); const col = new Float32Array(count * 3); const size = new Float32Array(count); const seed = new Float32Array(count);
  const tints = ['#ffffff', '#e7d9ff', '#ffd9ec', '#d8e8ff', '#fff1dd'].map(hex);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(gauss(rng), gauss(rng), gauss(rng)).normalize().multiplyScalar(400);
    pos.set([v.x, v.y, v.z], i * 3);
    const c = tints[(rng() * tints.length) | 0];
    col.set([c.r, c.g, c.b], i * 3);
    size[i] = 0.8 + Math.pow(rng(), 6) * 3.2;
    seed[i] = rng();
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  sg.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const starU = { uTime: { value: 0 }, uPixel: { value: pixelRatio }, uOpacity: { value: 1 } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    vertexShader: starVert, fragmentShader: starFrag, uniforms: starU, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  group.add(stars);

  const target = new THREE.Vector2();
  let tween = null;

  return {
    object: group,
    setParallax(x, y) { target.set(x, y); },
    setMood(name, { duration = 1.5 } = {}) {
      const to = MOODS[name] || MOODS.gift;
      const from = { glow: quadU.uGlow.value, neb: quadU.uNeb.value, bokeh: quadU.uBokeh.value, dark: quadU.uDark.value };
      if (tween) tween.resolve();
      return new Promise((resolve) => { tween = { from, to, t: 0, duration: Math.max(0.01, duration), resolve }; });
    },
    setStarOpacity(v) { starU.uOpacity.value = v; },
    setPixelRatio(pr) { starU.uPixel.value = pr; },
    update(dt, t) {
      quadU.uTime.value = t; starU.uTime.value = t;
      quadU.uAspect.value = camera.aspect;
      quadU.uPar.value.lerp(target, Math.min(1, dt * 4));
      stars.position.copy(camera.position);
      stars.rotation.set(quadU.uPar.value.y * 0.05, quadU.uPar.value.x * 0.08, 0);
      if (tween) {
        tween.t += dt;
        const k = Math.min(1, tween.t / tween.duration); const e = k * k * (3 - 2 * k);
        quadU.uGlow.value = tween.from.glow + (tween.to.glow - tween.from.glow) * e;
        quadU.uNeb.value = tween.from.neb + (tween.to.neb - tween.from.neb) * e;
        quadU.uBokeh.value = tween.from.bokeh + (tween.to.bokeh - tween.from.bokeh) * e;
        quadU.uDark.value = tween.from.dark + (tween.to.dark - tween.from.dark) * e;
        if (k >= 1) { const r = tween.resolve; tween = null; r(); }
      }
    },
    get parallax() { return quadU.uPar.value; }
  };
}
