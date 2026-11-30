import * as THREE from 'three';

/*
 * Five memory planets — real 3D meshes (procedural surface, atmosphere, rings, moons).
 * All shaders write display-space colour (see core/post.js), lit by one soft key light.
 */

export const PLANETS = {
  smile: {
    name: 'ดาวยิ้มละไม', meaning: 'ดาวที่สว่างขึ้นทุกครั้งที่เธอยิ้ม',
    colors: ['#ffb38a', '#ff8fb8', '#ffd9c2', '#ff6f9f'], swirl: 2.6, bands: 3.0, atmo: '#ffb0d0',
    ring: { inner: 1.35, outer: 2.05, colors: ['#ffd6a8', '#ff9fc6'], tilt: 0.42 }, moons: []
  },
  laugh: {
    name: 'ดาวเสียงหัวเราะ', meaning: 'หมุนเร็วเหมือนเสียงหัวเราะของเธอ',
    colors: ['#9ff0d8', '#ff9fd2', '#c9a4ff', '#fff1b8'], swirl: 0.6, bands: 9.0, atmo: '#b8fff0', spin: 0.9,
    ring: null, moons: [{ r: 0.17, dist: 1.6, speed: 1.6, color: '#ffd1ec' }, { r: 0.12, dist: 1.95, speed: -1.1, color: '#9ff0d8', incl: 0.5 }, { r: 0.09, dist: 1.4, speed: 2.4, color: '#fff1b8', incl: -0.6 }]
  },
  twin: {
    name: 'ดาวคู่โคจร', meaning: 'ต่อให้เดินหนี ก็ยังโคจรกลับมาเจอกันอยู่ดี',
    colors: ['#7fb4ff', '#a98bff', '#d9ecff', '#5a78e0'], swirl: 1.8, bands: 4.0, atmo: '#9cc8ff', size: 0.78, offset: -0.55,
    ring: null, moons: [{ r: 0.58, dist: 1.55, speed: 0.55, color: '#ff9fc6', planet: true, incl: 0.25 }]
  },
  dream: {
    name: 'ดาวม่วงนักฝัน', meaning: 'สีม่วงที่เธอชอบ เก็บความฝันของเธอไว้ทุกเรื่อง',
    colors: ['#6b3fd1', '#9a5bff', '#d0a8ff', '#3b1f8a'], swirl: 3.4, bands: 2.0, atmo: '#c79bff', aurora: '#9ff0d8',
    ring: { inner: 1.3, outer: 1.75, colors: ['#e7d9ff', '#9fd8ff'], tilt: -0.35, crystal: true }, moons: [{ r: 0.1, dist: 2.1, speed: 0.7, color: '#e7d9ff', incl: 0.3 }]
  },
  wish: {
    name: 'ดาวพร 16 ประการ', meaning: 'ดวงจันทร์ 16 ดวง แทนคำอวยพร 16 ปีของเธอ',
    colors: ['#ffcf7a', '#ffb3c7', '#fff1d6', '#f39a5b'], swirl: 1.4, bands: 5.0, atmo: '#ffe0a8',
    ring: null, moons: Array.from({ length: 16 }, (_, i) => ({ r: 0.065, dist: 1.6, speed: 0.45, phase: (i / 16) * Math.PI * 2, color: i % 2 ? '#fff1d6' : '#ffd1ec', incl: 0.38 }))
  }
};

const DISPLAY = /* glsl */`
vec3 toDisplay(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;
const NOISE = /* glsl */`
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
`;

const surfVert = /* glsl */`
varying vec3 vObj; varying vec3 vN; varying vec3 vV;
void main() {
  vObj = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const surfFrag = /* glsl */`
uniform vec3 uC0, uC1, uC2, uC3, uAtmo, uAurora, uLight;
uniform float uSwirl, uBands, uTime, uAuroraOn, uGlow;
varying vec3 vObj; varying vec3 vN; varying vec3 vV;
${NOISE}
${DISPLAY}
void main() {
  vec3 p = normalize(vObj);
  float warp = fbm(p * 2.2 + vec3(0.0, 0.0, uTime * 0.02)) * uSwirl;
  float band = sin((p.y + warp * 0.35) * uBands + warp * 2.0) * 0.5 + 0.5;
  float detail = fbm(p * 7.0 + warp);
  vec3 col = mix(uC0, uC1, smoothstep(0.15, 0.85, band));
  col = mix(col, uC2, smoothstep(0.62, 0.95, detail) * 0.7);
  col = mix(col, uC3, smoothstep(0.55, 0.8, 1.0 - band) * 0.35);
  // aurora glowing around the poles
  float pole = smoothstep(0.62, 0.92, abs(p.y)) * (0.6 + 0.4 * sin(atan(p.z, p.x) * 6.0 + uTime * 1.5 + detail * 6.0));
  col = mix(col, uAurora * 1.4, pole * uAuroraOn);
  // soft key light with a pastel terminator, plus a fill so the night side is never black
  float ndl = dot(vN, normalize(uLight));
  float lit = smoothstep(-0.35, 0.75, ndl);
  vec3 shade = col * (0.22 + 0.95 * lit) + col * uAtmo * 0.18 * (1.0 - lit);
  float fres = pow(1.0 - max(dot(vN, vV), 0.0), 2.6);
  shade += uAtmo * fres * (0.55 + 0.6 * lit);
  float spec = pow(max(dot(reflect(-normalize(uLight), vN), vV), 0.0), 30.0) * 0.25;
  shade += vec3(spec);
  gl_FragColor = vec4(toDisplay(shade) * uGlow, 1.0);
}`;

const atmoFrag = /* glsl */`
uniform vec3 uAtmo; uniform float uOpacity;
varying vec3 vObj; varying vec3 vN; varying vec3 vV;
${DISPLAY}
void main() {
  float f = pow(1.0 - abs(dot(vN, vV)), 3.0);
  float a = f * uOpacity;
  gl_FragColor = vec4(toDisplay(uAtmo) * a * 1.2, a);
}`;

const ringVert = /* glsl */`
varying vec2 vP; varying vec3 vN; varying vec3 vV;
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const ringFrag = /* glsl */`
uniform vec3 uA, uB; uniform float uInner, uOuter, uTime, uCrystal, uOpacity;
varying vec2 vP;
float h(float n) { return fract(sin(n * 91.7) * 43758.5453); }
${DISPLAY}
void main() {
  float r = length(vP);
  float k = (r - uInner) / (uOuter - uInner);
  if (k < 0.0 || k > 1.0) discard;
  float bands = 0.55 + 0.45 * sin(k * 46.0 + sin(k * 13.0) * 2.0);
  float gaps = smoothstep(0.02, 0.06, abs(k - 0.62));
  float edge = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.9, 1.0, k));
  float ang = atan(vP.y, vP.x);
  float cell = floor(ang * 60.0) + floor(k * 30.0) * 131.0;
  float sparkle = step(0.93, h(cell)) * (0.5 + 0.5 * sin(uTime * 3.0 + h(cell + 7.0) * 20.0));
  vec3 col = mix(uA, uB, k);
  float a = bands * gaps * edge * (0.45 + 0.25 * uCrystal) * uOpacity;
  vec3 c = toDisplay(col) * a + vec3(sparkle * edge * 0.8 * uOpacity);
  gl_FragColor = vec4(c, a);
}`;

const hex = (h) => new THREE.Color(h);
const KEY_LIGHT = new THREE.Vector3(-0.55, 0.6, 0.6);

function surfaceMaterial(def, colors = def.colors) {
  const [c0, c1, c2, c3] = colors.map(hex);
  return new THREE.ShaderMaterial({
    vertexShader: surfVert, fragmentShader: surfFrag,
    uniforms: {
      uC0: { value: c0 }, uC1: { value: c1 }, uC2: { value: c2 }, uC3: { value: c3 },
      uAtmo: { value: hex(def.atmo) }, uAurora: { value: hex(def.aurora || '#ffffff') }, uAuroraOn: { value: def.aurora ? 1 : 0 },
      uLight: { value: KEY_LIGHT.clone() }, uSwirl: { value: def.swirl }, uBands: { value: def.bands }, uTime: { value: 0 }, uGlow: { value: 1 }
    }
  });
}

/** One planet (group centred on the origin, body radius 1 × def.size). */
export function createPlanet(key, { segments = 64 } = {}) {
  const def = PLANETS[key];
  const group = new THREE.Group();
  const spinner = new THREE.Group();          // drag / auto spin
  group.add(spinner);
  const size = def.size ?? 1;
  const bodyPivot = new THREE.Group();
  bodyPivot.position.x = def.offset ?? 0;
  spinner.add(bodyPivot);
  const geo = new THREE.SphereGeometry(size, segments, Math.round(segments * 0.75));
  const mats = [];
  const body = new THREE.Mesh(geo, surfaceMaterial(def)); mats.push(body.material);
  bodyPivot.add(body);
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: surfVert, fragmentShader: atmoFrag, uniforms: { uAtmo: { value: hex(def.atmo) }, uOpacity: { value: 1 } },
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending
  });
  mats.push(atmoMat);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(size * 1.16, 48, 32), atmoMat);
  bodyPivot.add(atmo);

  let ringMat = null;
  if (def.ring) {
    const { inner, outer, colors, tilt, crystal } = def.ring;
    ringMat = new THREE.ShaderMaterial({
      vertexShader: ringVert, fragmentShader: ringFrag,
      uniforms: { uA: { value: hex(colors[0]) }, uB: { value: hex(colors[1]) }, uInner: { value: inner * size }, uOuter: { value: outer * size }, uTime: { value: 0 }, uCrystal: { value: crystal ? 1 : 0 }, uOpacity: { value: 1 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    });
    mats.push(ringMat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(inner * size, outer * size, 128, 1), ringMat);
    ring.rotation.x = -Math.PI / 2 + tilt;
    ring.rotation.y = tilt * 0.3;
    bodyPivot.add(ring);
  }

  const moons = def.moons.map((m) => {
    const pivot = new THREE.Group();
    pivot.rotation.x = m.incl ?? 0;
    pivot.rotation.y = m.phase ?? 0;
    const moonDef = m.planet
      ? { ...def, colors: ['#ff9fc6', '#ffc1dc', '#fff1f6', '#e86fa8'], atmo: '#ffb8dc', aurora: null }
      : { ...def, colors: [m.color, m.color, '#ffffff', m.color], swirl: 0.8, bands: 3, atmo: m.color, aurora: null };
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(m.r, m.planet ? 48 : 20, m.planet ? 36 : 14), surfaceMaterial(moonDef));
    mats.push(mesh.material);
    mesh.position.x = m.dist;
    pivot.add(mesh);
    if (m.planet) {
      const glow = new THREE.Mesh(new THREE.SphereGeometry(m.r * 1.18, 32, 24), atmoMat.clone());
      glow.material.uniforms.uAtmo.value = hex('#ffb8dc');
      mats.push(glow.material);
      mesh.add(glow);
    }
    bodyPivot.add(pivot);
    return { pivot, mesh, speed: m.speed };
  });

  const spinSpeed = def.spin ?? 0.25;
  return {
    key, def, group, spinner, body,
    /** half-size used to fit on screen */
    extent: Math.max(size * (def.ring ? def.ring.outer : 1.15), ...def.moons.map((m) => Math.abs(def.offset ?? 0) + m.dist + m.r)),
    setGlow(v) { for (const m of mats) if (m.uniforms.uGlow) m.uniforms.uGlow.value = v; },
    setOpacity(v) { for (const m of mats) if (m.uniforms.uOpacity) m.uniforms.uOpacity.value = v; },
    update(dt, t) {
      body.rotation.y += dt * spinSpeed;
      for (const m of mats) if (m.uniforms.uTime) m.uniforms.uTime.value = t;
      for (const m of moons) m.pivot.rotation.y += dt * m.speed;
    },
    dispose() {
      group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of mats) m.dispose();
    }
  };
}
