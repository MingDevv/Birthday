import * as THREE from 'three';

/*
 * Warp = two layers, both camera-relative:
 *  1. a full-screen streak/nebula tunnel (thin saturated light lanes with hot white cores,
 *     a swirling coloured cloud wall, a small bright core) — additive;
 *  2. real 3D stardust that flies at the camera (denser + longer as speed rises).
 * Colours are deliberately saturated: the backdrop stays dark between lanes.
 */

const vert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const frag = /* glsl */`
uniform float uTravel, uSpeed, uHue, uFlash, uOpacity, uAspect, uTime;
varying vec2 vUv;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
vec3 hsv(float h, float s, float v) {
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x) / 6.28318 + 0.5;
  float depth = 0.35 / (r + 0.02);
  float s = uSpeed;
  float hue = uHue / 360.0;
  vec3 col = vec3(0.0);

  // coloured cloud wall of the tunnel (wraps seamlessly around the angle)
  float ang = a * 6.28318;
  vec2 q = vec2(cos(ang), sin(ang)) * 2.2 + vec2(depth * 0.9 + uTravel * 1.6, 0.0);
  float n = noise(q * 1.3) * 0.65 + noise(q * 3.1 + 4.0) * 0.35;
  float wall = smoothstep(0.42, 0.95, n) * smoothstep(0.08, 0.7, r);
  col += hsv(fract(hue + n * 0.18 - 0.05), 0.9, 1.0) * wall * wall * (0.06 + 0.14 * s);

  // light lanes: three palettes (base hue, +pink, -blue), thin with a white-hot core
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float bins = layer == 0 ? 120.0 : (layer == 1 ? 70.0 : 44.0);
    float id = floor(a * bins);
    float lane = fract(a * bins);
    float h = hash(id + fl * 31.0);
    float width = 0.05 + 0.07 * s;
    float d = abs(lane - 0.5) * 2.0 * (0.6 + r);
    float line = smoothstep(width, 0.0, d);
    float core = smoothstep(width * 0.35, 0.0, d);
    float t = uTravel * (0.7 + h * 0.8) + h * 13.0;
    float seg = fract(depth * (0.25 + 0.15 * h) + t);
    float len = 0.1 + 0.55 * s;
    float streak = smoothstep(0.0, 0.03, seg) * (1.0 - smoothstep(0.03, len, seg));
    float live = step(0.45 - 0.3 * s, h);
    float shift = layer == 0 ? 0.0 : (layer == 1 ? 0.06 : -0.14);
    vec3 c = hsv(fract(hue + shift + h * 0.08 - 0.04), 0.88, 1.0);
    float fade = smoothstep(0.03, 0.45, r);
    col += (c * line * 1.25 + vec3(1.0, 0.95, 1.0) * core * 0.9) * streak * live * fade * (0.45 + 0.75 * s);
  }

  // small bright core: saturated halo + white pinpoint
  col += hsv(hue, 0.8, 1.0) * exp(-r * 11.0) * (0.22 + 0.45 * s);
  col += vec3(1.0) * exp(-r * 38.0) * (0.35 + 0.6 * s);
  col += vec3(1.0, 0.745, 0.882) * uFlash;
  gl_FragColor = vec4(col * uOpacity, 1.0);
  // written straight as display colour: no linear→sRGB lift, so faint glow stays dark
}
`;

const dustVert = /* glsl */`
uniform float uTravel, uSpeed, uPixel, uOpacity, uFar;
attribute vec3 aSeed;   // x: radius, y: angle, z: phase
attribute vec3 aCol;
varying vec3 vCol; varying float vA;
void main() {
  float z = -uFar + mod(aSeed.z * uFar + uTravel * 22.0 * (0.75 + 0.5 * fract(aSeed.z * 7.0)), uFar);
  vec3 pos = vec3(cos(aSeed.y) * aSeed.x, sin(aSeed.y) * aSeed.x, z);
  vec4 clip = projectionMatrix * vec4(pos, 1.0);
  gl_Position = clip;
  float near = 1.0 - (-z / uFar);                    // 0 far → 1 at the camera
  vCol = aCol;
  vA = smoothstep(0.0, 0.25, near) * (1.0 - smoothstep(0.93, 1.0, near)) * uOpacity * (0.55 + 0.45 * uSpeed);
  gl_PointSize = clamp((1.6 + uSpeed * 2.4) * uPixel * (18.0 / max(1.0, -z)), 1.0, 26.0 * uPixel);
}
`;
const dustFrag = /* glsl */`
varying vec3 vCol; varying float vA;
void main() {
  float d2 = dot(gl_PointCoord - 0.5, gl_PointCoord - 0.5) * 4.0;
  if (d2 > 1.0) discard;
  float a = (exp(-d2 * 6.0) + exp(-d2 * 40.0) * 0.8) * vA;
  gl_FragColor = vec4((vCol + vec3(exp(-d2 * 40.0) * 0.6)) * a, a);
  // written straight as display colour: no linear→sRGB lift, so faint glow stays dark
}
`;

const DUST_COUNTS = { low: 2500, medium: 5000, high: 8000, ultra: 8000 };
const DUST_TINTS = ['#ff4fb8', '#b44dff', '#7a6bff', '#4fc3ff', '#ff8fd2', '#ffffff', '#d58bff'];

/** Full-screen warp streaks + flying 3D stardust; additive over the scene. */
export function createWarpTunnel({ tier = 'medium', pixelRatio = 1 } = {}) {
  const group = new THREE.Group();
  const uniforms = {
    uTravel: { value: 0 }, uSpeed: { value: 0 }, uHue: { value: 280 }, uFlash: { value: 0 },
    uOpacity: { value: 0 }, uAspect: { value: 1 }, uTime: { value: 0 }
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, uniforms, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  group.add(mesh);

  const count = DUST_COUNTS[tier] || DUST_COUNTS.medium;
  const seeds = new Float32Array(count * 3);
  const cols = new Float32Array(count * 3);
  const tints = DUST_TINTS.map((h) => new THREE.Color(h));
  let state = 0x2f6b1d;
  const rnd = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = 0.6 + Math.pow(rnd(), 0.7) * 7.5;
    seeds[i * 3 + 1] = rnd() * Math.PI * 2;
    seeds[i * 3 + 2] = rnd();
    const c = tints[(rnd() * tints.length) | 0];
    cols.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(cols, 3));
  const dustU = {
    uTravel: uniforms.uTravel, uSpeed: uniforms.uSpeed, uOpacity: uniforms.uOpacity,
    uPixel: { value: pixelRatio }, uFar: { value: 60 }
  };
  const dust = new THREE.Points(geo, new THREE.ShaderMaterial({
    vertexShader: dustVert, fragmentShader: dustFrag, uniforms: dustU, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 2;
  group.add(dust);

  let flash = 0;
  return {
    object: group,
    uniforms,
    setSpeed(s) { uniforms.uSpeed.value = s; },
    setHue(deg) { uniforms.uHue.value = deg; },
    setOpacity(o) { uniforms.uOpacity.value = o; },
    setPixelRatio(pr) { dustU.uPixel.value = pr; },
    flash(alpha = 0.15) { flash = Math.min(0.35, Math.max(flash, alpha)); },
    update(dt, t, aspect) {
      uniforms.uTime.value = t;
      uniforms.uAspect.value = aspect;
      uniforms.uTravel.value += dt * (0.25 + uniforms.uSpeed.value * 2.2);
      flash *= Math.exp(-dt * 5);
      uniforms.uFlash.value = flash;
    },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); geo.dispose(); dust.material.dispose(); }
  };
}
