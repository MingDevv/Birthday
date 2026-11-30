import * as THREE from 'three';

/*
 * The solar system of memories: five real planets (photo textures) orbiting a glowing crystal heart.
 * The heart is the light source, so every planet is lit on the side facing it.
 * All shaders write display-space colour (see core/post.js).
 */

import { TEXTS } from '../../config/texts.js';

const TEX = (f) => `${import.meta.env.BASE_URL}textures/planets/${f}`;

const DEG = Math.PI / 180;
/* `park`: where each planet stops once the tour starts, spaced so planets and labels never overlap. */
export const SOLAR_PLANETS = {
  venus: {
    name: 'ดาวศุกร์', meaning: 'ดาวที่สว่างที่สุดบนฟ้า แต่ก็ยังสว่างสู้รอยยิ้มของเธอไม่ได้',
    map: '2k_venus_atmosphere.jpg', base: '#e8c48f', atmo: '#ffd9a0', r: 0.25, orbit: 0.88, speed: 0.34, park: 215 * DEG
  },
  earth: {
    name: 'โลกกับดวงจันทร์', meaning: 'ดวงจันทร์ไม่เคยไปไหน คอยหมุนอยู่ข้างโลกเสมอ เหมือนชั้นที่รอฟังมุกเธอ',
    map: '2k_earth_daymap.jpg', clouds: '1k_earth_clouds.jpg', base: '#4a7fd6', atmo: '#8cc4ff', r: 0.27, orbit: 1.24, speed: 0.27, park: 345 * DEG,
    moon: { map: '1k_moon.jpg', r: 0.075, dist: 0.44, speed: 1.3 }
  },
  mars: {
    name: 'ดาวอังคาร', meaning: 'ต่อให้โคจรหนีไปไกลแค่ไหน สุดท้ายก็วนกลับมาเจอกันอยู่ดี',
    map: '2k_mars.jpg', base: '#c8643c', atmo: '#ffae80', r: 0.21, orbit: 1.6, speed: 0.22, park: 95 * DEG
  },
  jupiter: {
    name: 'ดาวพฤหัสบดี', meaning: 'ดาวที่ใจใหญ่ที่สุด คอยปกป้องดาวดวงอื่นเงียบๆ เหมือนที่เธอใส่ใจทุกคน',
    map: '2k_jupiter.jpg', base: '#d9b38c', atmo: '#ffd8b0', r: 0.42, orbit: 2.04, speed: 0.15, park: 265 * DEG
  },
  saturn: {
    name: 'ดาวเสาร์', meaning: 'เจ้าของวงแหวนที่สวยที่สุด ขอให้ปีที่ 16 ของเธอสวยแบบนี้เลย',
    map: '2k_saturn.jpg', ring: '2k_saturn_ring_alpha.png', base: '#e6cf98', atmo: '#ffe7b0', r: 0.33, orbit: 2.52, speed: 0.11, park: 135 * DEG
  }
};
// names and meanings come from src/config/texts.js
for (const [k, p] of Object.entries(SOLAR_PLANETS)) Object.assign(p, TEXTS.planets[k] || {});
export const SYSTEM_RADIUS = 2.52 + 0.33 * 1.3;

const DISPLAY = /* glsl */`
vec3 toDisplay(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
`;

const litVert = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

/* Planet surface: photo texture (or base colour), lit from the heart (or a key light when in focus). */
const surfFrag = /* glsl */`
uniform sampler2D uMap; uniform float uHasMap; uniform vec3 uBase, uAtmo, uHeartView, uKey;
uniform float uFocus, uGlow, uAlphaMap, uOpacity;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vViewPos;
${DISPLAY}
void main() {
  vec4 tex = texture2D(uMap, vUv);
  vec3 albedo = mix(srgbToLinear(uBase), srgbToLinear(tex.rgb), uHasMap);
  float alpha = 1.0;
  if (uAlphaMap > 0.5) { alpha = dot(tex.rgb, vec3(0.333)) * uHasMap; albedo = vec3(1.0); }
  vec3 L = normalize(mix(uHeartView - vViewPos, uKey, uFocus));
  float ndl = dot(vN, L);
  float lit = smoothstep(-0.12, 0.6, ndl);
  lit = max(lit, 0.32 * (1.0 - uFocus));   // the night side facing you stays readable in the sky view
  vec3 atmo = srgbToLinear(uAtmo);
  vec3 col = albedo * (0.07 + 1.25 * lit) + albedo * atmo * 0.08;
  float fres = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
  col += atmo * fres * (0.25 + 0.75 * lit);
  gl_FragColor = vec4(toDisplay(col) * uGlow, alpha * uOpacity);
}`;

const atmoFrag = /* glsl */`
uniform vec3 uAtmo; uniform float uOpacity;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vViewPos;
${DISPLAY}
void main() {
  float f = pow(1.0 - abs(dot(vN, vV)), 3.2);
  float a = f * uOpacity * 0.9;
  gl_FragColor = vec4(uAtmo * a, a);
}`;

/* Saturn's ring: the strip texture is sampled by radius. */
const ringVert = /* glsl */`
varying vec3 vP; varying vec3 vViewPos;
void main() { vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vViewPos = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const ringFrag = /* glsl */`
uniform sampler2D uMap; uniform float uHasMap, uInner, uOuter, uOpacity, uGlow;
varying vec3 vP; varying vec3 vViewPos;
${DISPLAY}
void main() {
  float t = (length(vP.xy) - uInner) / (uOuter - uInner);
  if (t < 0.0 || t > 1.0) discard;
  vec4 tex = texture2D(uMap, vec2(t, 0.5));
  vec3 col = mix(vec3(0.85, 0.75, 0.55), srgbToLinear(tex.rgb), uHasMap);
  float a = mix(0.55 * (0.5 + 0.5 * sin(t * 40.0)), tex.a, uHasMap) * uOpacity;
  gl_FragColor = vec4(toDisplay(col * 0.9) * uGlow, a);
}`;

/* Crystal heart: iridescent glass with a beating inner glow. */
const heartFrag = /* glsl */`
uniform float uTime, uBeat, uOpacity;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vViewPos;
${DISPLAY}
void main() {
  float ndv = max(dot(vN, vV), 0.0);
  float fres = pow(1.0 - ndv, 2.2);
  // thin-film rainbow that shifts with the viewing angle
  vec3 film = 0.5 + 0.5 * cos(6.2831 * (fres * 1.3 + uTime * 0.05 + vec3(0.0, 0.33, 0.67)));
  vec3 core = vec3(1.0, 0.42, 0.72) * (0.55 + 0.45 * uBeat);
  vec3 glass = mix(vec3(0.55, 0.25, 0.85), vec3(1.0, 0.6, 0.85), ndv);
  vec3 col = glass * 0.35 + core * pow(ndv, 1.5) * 0.9 + film * fres * 0.9;
  float spec = pow(max(dot(reflect(-normalize(vec3(-0.4, 0.7, 0.6)), vN), vV), 0.0), 40.0);
  col += vec3(spec * 1.2);
  gl_FragColor = vec4(toDisplay(col), (0.82 + fres * 0.18) * uOpacity);
}`;

function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.95);
  s.bezierCurveTo(-0.32, -0.62, -1.0, -0.3, -1.0, 0.22);
  s.bezierCurveTo(-1.0, 0.72, -0.48, 0.98, 0, 0.58);
  s.bezierCurveTo(0.48, 0.98, 1.0, 0.72, 1.0, 0.22);
  s.bezierCurveTo(1.0, -0.3, 0.32, -0.62, 0, -0.95);
  return s;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,190,225,1)'); grad.addColorStop(0.25, 'rgba(255,120,190,0.55)'); grad.addColorStop(1, 'rgba(160,80,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createSolarSystem({ tier = 'medium' } = {}) {
  const seg = tier === 'low' ? 40 : 64;
  const root = new THREE.Group();           // world placement + scale
  const tilt = new THREE.Group();           // orbital plane seen from above
  tilt.rotation.x = 0.95;
  root.add(tilt);
  const mats = []; const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const loader = new THREE.TextureLoader();
  const loadInto = (file, uniform, flag) => loader.load(TEX(file), (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; keep(t); uniform.value = t; if (flag) flag.value = 1; }, undefined, () => {});
  const heartView = new THREE.Vector3();
  const KEY = new THREE.Vector3(-0.6, 0.55, 0.6).normalize();

  // --- crystal heart ---
  const heartGeo = keep(new THREE.ExtrudeGeometry(heartShape(), { depth: 0.36, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.2, bevelSegments: 8, curveSegments: 32 }));
  heartGeo.center();
  const heartU = { uTime: { value: 0 }, uBeat: { value: 0 }, uOpacity: { value: 1 } };
  const heartMat = keep(new THREE.ShaderMaterial({ vertexShader: litVert, fragmentShader: heartFrag, uniforms: heartU, transparent: true }));
  const heart = new THREE.Mesh(heartGeo, heartMat);
  heart.scale.setScalar(0.3);
  const heartHolder = new THREE.Group();     // keeps the heart upright against the tilted plane
  heartHolder.add(heart);
  root.add(heartHolder);
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(glowTexture()), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
  halo.scale.setScalar(1.7);
  heartHolder.add(halo);

  // --- orbits ---
  const orbitMat = keep(new THREE.LineBasicMaterial({ color: new THREE.Color('#d9a8ff'), transparent: true, opacity: 0.45, depthWrite: false }));
  for (const def of Object.values(SOLAR_PLANETS)) {
    const pts = Array.from({ length: 129 }, (_, i) => { const a = (i / 128) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * def.orbit, 0, Math.sin(a) * def.orbit); });
    const line = new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(pts)), orbitMat);
    line.rotation.x = 0; tilt.add(line);
  }

  const surfaceMat = (def, map, { alphaMap = false } = {}) => {
    const u = {
      uMap: { value: null }, uHasMap: { value: 0 }, uBase: { value: new THREE.Color(def.base) }, uAtmo: { value: new THREE.Color(def.atmo) },
      uHeartView: { value: heartView }, uKey: { value: KEY }, uFocus: { value: 0 }, uGlow: { value: 1 }, uAlphaMap: { value: alphaMap ? 1 : 0 }, uOpacity: { value: 1 }
    };
    if (map) loadInto(map, u.uMap, u.uHasMap);
    const m = keep(new THREE.ShaderMaterial({ vertexShader: litVert, fragmentShader: surfFrag, uniforms: u, transparent: alphaMap, depthWrite: !alphaMap }));
    mats.push(m);
    return m;
  };

  const planets = Object.entries(SOLAR_PLANETS).map(([key, def], i) => {
    const pivot = new THREE.Group();
    pivot.rotation.y = i * 1.9 + 0.4;
    tilt.add(pivot);
    const group = new THREE.Group();          // what moves in and out of focus
    group.position.set(def.orbit, 0, 0);
    pivot.add(group);
    const counter = new THREE.Group();        // kept upright on screen every frame (see update)
    group.add(counter);
    const spinner = new THREE.Group();
    counter.add(spinner);
    const body = new THREE.Mesh(keep(new THREE.SphereGeometry(def.r, seg, Math.round(seg * 0.75))), surfaceMat(def, def.map));
    spinner.add(body);
    if (def.clouds) {
      const clouds = new THREE.Mesh(keep(new THREE.SphereGeometry(def.r * 1.02, seg, Math.round(seg * 0.75))), surfaceMat(def, def.clouds, { alphaMap: true }));
      spinner.add(clouds);
      body.userData.clouds = clouds;
    }
    const atmoMat = keep(new THREE.ShaderMaterial({
      vertexShader: litVert, fragmentShader: atmoFrag, uniforms: { uAtmo: { value: new THREE.Color(def.atmo) }, uOpacity: { value: 1 } },
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending
    }));
    mats.push(atmoMat);
    counter.add(new THREE.Mesh(keep(new THREE.SphereGeometry(def.r * 1.14, 40, 28)), atmoMat));
    let ring = null;
    if (def.ring) {
      const inner = def.r * 1.25; const outer = def.r * 2.3;
      const ru = { uMap: { value: null }, uHasMap: { value: 0 }, uInner: { value: inner }, uOuter: { value: outer }, uOpacity: { value: 1 }, uGlow: { value: 1 } };
      loadInto(def.ring, ru.uMap, ru.uHasMap);
      const rm = keep(new THREE.ShaderMaterial({ vertexShader: ringVert, fragmentShader: ringFrag, uniforms: ru, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      mats.push(rm);
      ring = new THREE.Mesh(keep(new THREE.RingGeometry(inner, outer, 128, 1)), rm);
      ring.rotation.x = -Math.PI / 2 + 0.45;
      counter.add(ring);
    }
    let moon = null;
    if (def.moon) {
      const mp = new THREE.Group(); mp.rotation.x = 0.3; counter.add(mp);
      const mesh = new THREE.Mesh(keep(new THREE.SphereGeometry(def.moon.r, 24, 18)), surfaceMat({ base: '#bbbbbb', atmo: '#dddddd' }, def.moon.map));
      mesh.position.x = def.moon.dist; mp.add(mesh);
      moon = { pivot: mp, speed: def.moon.speed };
    }
    const extent = def.ring ? def.r * 2.3 : def.moon ? def.moon.dist + def.moon.r : def.r * 1.14;
    return { key, def, pivot, group, counter, spinner, body, extent, ring, moon };
  });

  // which materials belong to which planet (for focus lighting / fading)
  for (const p of planets) {
    const own = [];
    p.group.traverse((o) => { if (o.material) own.push(o.material); });
    p.mats = own;
    p.setFocus = (v) => { for (const m of own) if (m.uniforms?.uFocus) m.uniforms.uFocus.value = v; };
    p.setFade = (v) => { for (const m of own) { if (m.uniforms?.uOpacity) m.uniforms.uOpacity.value = v; if (m.uniforms?.uGlow) m.uniforms.uGlow.value = v; } };
  }

  const tmp = new THREE.Vector3();
  let parking = null;
  const upright = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.28, 0, 0));
  const pq = new THREE.Quaternion();
  return {
    object: root, tilt, heart, heartHolder, planets,
    byKey: (k) => planets.find((p) => p.key === k),
    /** Glide every planet (forwards) to its parking angle and keep it there. Resolves when parked. */
    park(duration = 2.4) {
      const TAU = Math.PI * 2;
      const from = planets.map((p) => p.pivot.rotation.y);
      const to = planets.map((p, i) => p.def.park + Math.ceil((from[i] - p.def.park) / TAU - 1e-6) * TAU);
      for (const p of planets) p.parked = true;
      return new Promise((done) => { parking = { t: 0, duration: Math.max(0.001, duration), from, to, done }; });
    },
    setOpacity(v) {
      heartU.uOpacity.value = v; halo.material.opacity = v; orbitMat.opacity = 0.45 * v;
    },
    update(dt, t, camera) {
      heartU.uTime.value = t;
      const beat = Math.pow(Math.max(0, Math.sin(t * 2.4)), 12) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 2.4 - 0.5)), 12);
      heartU.uBeat.value = beat;
      heart.scale.setScalar(0.3 * (1 + beat * 0.06));
      heart.rotation.y = Math.sin(t * 0.5) * 0.5;
      halo.material.rotation = t * 0.1;
      // heart position in view space = light source for every planet
      heartHolder.getWorldPosition(tmp);
      heartView.copy(tmp).applyMatrix4(camera.matrixWorldInverse);
      if (parking) {
        parking.t += dt;
        const k = Math.min(1, parking.t / parking.duration); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        planets.forEach((p, i) => { p.pivot.rotation.y = parking.from[i] + (parking.to[i] - parking.from[i]) * e; });
        if (k >= 1) { const d = parking.done; parking = null; d(); }
      }
      for (const p of planets) {
        if (!p.frozen && !p.parked) p.pivot.rotation.y += dt * p.def.speed;
        p.body.rotation.y += dt * 0.25;
        if (p.body.userData.clouds) p.body.userData.clouds.rotation.y += dt * 0.31;
        if (p.moon) p.moon.pivot.rotation.y += dt * p.moon.speed;
        // stand upright on screen whatever the orbit / tilt / focus parent is
        p.group.getWorldQuaternion(pq);
        p.counter.quaternion.copy(pq.invert()).multiply(upright);
      }
    },
    dispose() { for (const d of disposables) d.dispose?.(); }
  };
}
