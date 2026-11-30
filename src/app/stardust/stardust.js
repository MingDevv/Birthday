import * as THREE from 'three';
import { MORPH_GLSL, blendInto, pointMorph } from './morph.js';

const vertexShader = /* glsl */`
uniform float uMorph, uStagger, uSwirl, uTime, uPixel, uRibbon, uWind, uTwinkle, uSizeMul, uShimmer;
attribute vec3 aFrom, aTo, aColFrom, aColTo;
attribute float aSizeFrom, aSizeTo, aSeed, aTag;
varying vec3 vCol;
varying float vAlpha;
varying float vFlare;
${MORPH_GLSL}
void main() {
  float m = pointMorph(uMorph, aSeed, uStagger);
  vec3 p = blendPos(aFrom, aTo, m, uSwirl);
  vAlpha = 1.0;
  if (aTag > 0.5 && aTag < 1.5) {           // ribbon unravels and drifts away
    float r = uRibbon;
    p += normalize(p + vec3(0.0001)) * r * (0.5 + aSeed * 1.6);
    p.y += r * r * aSeed * 1.2;
    p.x += sin(uTime * 2.0 + aSeed * 20.0) * 0.08 * r;
    vAlpha = 1.0 - smoothstep(0.55, 1.0, r);
  } else if (aTag > 1.5) {                   // candle flames lean in the wind and flicker
    float h = max(p.y - 0.3, 0.0);
    p.x += uWind * h * 2.2 + sin(uTime * 11.0 + aSeed * 31.0) * 0.012 * h * 6.0;
    p.y -= uWind * h * 0.35;
  }
  vCol = mix(aColFrom, aColTo, m);
  // rainbow shimmer: a soft band of colour that sweeps across the shape
  float wave = sin(dot(p, vec3(0.9, 0.65, 0.35)) * 1.1 - uTime * 1.5);
  float band = smoothstep(0.55, 1.0, wave);
  vec3 rainbow = 0.55 + 0.45 * cos(6.2831 * (dot(p, vec3(0.12, 0.09, 0.05)) - uTime * 0.12 + vec3(0.0, 0.22, 0.55)));
  rainbow.g *= 0.72; // candy pinks, lilacs, sky blues and golds; little green
  float lum = max(max(vCol.r, vCol.g), vCol.b);
  vCol = mix(vCol, rainbow * max(lum, 0.35) * 1.15, band * uShimmer);
  float tw = mix(1.0, 0.7 + 0.3 * sin(uTime * (1.3 + aSeed * 3.0) + aSeed * 50.0), uTwinkle);
  vAlpha *= tw;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = mix(aSizeFrom, aSizeTo, m) * uSizeMul;
  gl_PointSize = clamp(size * uPixel * (10.0 / max(-mv.z, 0.05)), 0.0, 48.0);
  // big points get a twinkling four-point flare
  vFlare = smoothstep(9.0, 26.0, gl_PointSize / max(uPixel / 3.2, 0.5)) * (0.55 + 0.45 * sin(uTime * (1.7 + aSeed * 2.3) + aSeed * 40.0));
}
`;

const fragmentShader = /* glsl */`
uniform float uOpacity, uGain;
varying vec3 vCol;
varying float vAlpha;
varying float vFlare;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d2 = dot(q, q) * 4.0;
  if (d2 > 1.0) discard;
  float core = exp(-d2 * 9.0);
  float hot = exp(-d2 * 60.0);
  float halo = (1.0 - d2) * 0.16;
  vec2 aq = abs(q) * 2.0;
  float flare = (exp(-aq.y * 28.0) * (1.0 - aq.x) + exp(-aq.x * 28.0) * (1.0 - aq.y)) * vFlare;
  float a = (core + halo + flare * 0.9) * vAlpha * uOpacity * uGain;
  // a touch more saturation and a white-hot centre (display-space colour, summed additively)
  vec3 c = mix(vec3(dot(vCol, vec3(0.299, 0.587, 0.114))), vCol, 1.25);
  c = clamp(c, 0.0, 1.0) + hot * 0.55;
  gl_FragColor = vec4(c * a, a);
}
`;

/** One particle system for the whole story. */
export function createStardust({ count, rng, pixelRatio = 1, ghosts = 0 }) {
  const geo = new THREE.BufferGeometry();
  const mk = (size) => new Float32Array(count * size);
  const attrs = {
    aFrom: new THREE.BufferAttribute(mk(3), 3), aTo: new THREE.BufferAttribute(mk(3), 3),
    aColFrom: new THREE.BufferAttribute(mk(3), 3), aColTo: new THREE.BufferAttribute(mk(3), 3),
    aSizeFrom: new THREE.BufferAttribute(mk(1), 1), aSizeTo: new THREE.BufferAttribute(mk(1), 1),
    aSeed: new THREE.BufferAttribute(mk(1), 1), aTag: new THREE.BufferAttribute(mk(1), 1)
  };
  for (let i = 0; i < count; i++) attrs.aSeed.array[i] = rng();
  for (const [k, a] of Object.entries(attrs)) { a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
  geo.setAttribute('position', attrs.aTo); // for bounds only
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);

  const uniforms = {
    uMorph: { value: 1 }, uStagger: { value: 0.4 }, uSwirl: { value: 0.6 }, uTime: { value: 0 },
    uPixel: { value: 3.2 * pixelRatio }, uRibbon: { value: 0 }, uWind: { value: 0 }, uTwinkle: { value: 1 },
    uSizeMul: { value: 1 }, uOpacity: { value: 1 }, uShimmer: { value: 0.55 },
    uGain: { value: 0.5 * Math.sqrt(25000 / count) }
  };
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor
  });
  const object = new THREE.Points(geo, material);
  object.frustumCulled = false;
  object.renderOrder = 2;

  // comet tails: dimmer copies that run a little behind in the morph, only while morphing
  const ghostList = Array.from({ length: ghosts }, (_, k) => {
    const gu = { ...uniforms, uMorph: { value: 1 }, uOpacity: { value: 0 }, uSizeMul: { value: 1 }, uShimmer: { value: 0.9 } };
    const gm = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: gu, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const g = new THREE.Points(geo, gm);
    g.frustumCulled = false; g.renderOrder = 1; g.visible = false;
    object.add(g);
    return { g, gu, lag: 0.03 * (k + 1), fade: 0.5 / (k + 1) };
  });

  let tween = null;
  const scratch = mk(3);

  function write(dstPos, dstCol, dstSize, shape) {
    dstPos.array.set(shape.positions);
    dstCol.array.set(shape.colors);
    dstSize.array.set(shape.sizes);
    dstPos.needsUpdate = dstCol.needsUpdate = dstSize.needsUpdate = true;
  }
  function writeTags(shape) {
    const t = attrs.aTag.array;
    for (let i = 0; i < count; i++) t[i] = shape.tags ? shape.tags[i] : 0;
    attrs.aTag.needsUpdate = true;
  }
  /** Freeze the current visual state into the "from" buffers. */
  function bake() {
    const m = uniforms.uMorph.value;
    if (m >= 1) {
      attrs.aFrom.array.set(attrs.aTo.array);
      attrs.aColFrom.array.set(attrs.aColTo.array);
      attrs.aSizeFrom.array.set(attrs.aSizeTo.array);
    } else {
      blendInto(scratch, attrs.aFrom.array, attrs.aTo.array, attrs.aSeed.array, m, { stagger: uniforms.uStagger.value, swirl: uniforms.uSwirl.value });
      attrs.aFrom.array.set(scratch);
      const s = uniforms.uStagger.value;
      for (let i = 0; i < count; i++) {
        const k = pointMorph(m, attrs.aSeed.array[i], s);
        for (let c = 0; c < 3; c++) {
          const j = i * 3 + c;
          attrs.aColFrom.array[j] += (attrs.aColTo.array[j] - attrs.aColFrom.array[j]) * k;
        }
        attrs.aSizeFrom.array[i] += (attrs.aSizeTo.array[i] - attrs.aSizeFrom.array[i]) * k;
      }
    }
    attrs.aFrom.needsUpdate = attrs.aColFrom.needsUpdate = attrs.aSizeFrom.needsUpdate = true;
  }

  return {
    object, count, uniforms,
    /** Jump to a shape instantly. */
    set(shape) {
      if (tween) { tween.resolve(); tween = null; }
      write(attrs.aTo, attrs.aColTo, attrs.aSizeTo, shape);
      write(attrs.aFrom, attrs.aColFrom, attrs.aSizeFrom, shape);
      writeTags(shape);
      uniforms.uMorph.value = 1;
    },
    /** Flow every point to a new shape. */
    morphTo(shape, { duration = 1.6, stagger = 0.4, swirl = 0.6 } = {}) {
      bake();
      if (tween) tween.resolve();
      write(attrs.aTo, attrs.aColTo, attrs.aSizeTo, shape);
      writeTags(shape);
      uniforms.uMorph.value = 0;
      uniforms.uStagger.value = stagger;
      uniforms.uSwirl.value = swirl;
      return new Promise((resolve) => { tween = { t: 0, duration: Math.max(0.01, duration), resolve }; });
    },
    get morphing() { return !!tween; },
    setPixelRatio(pr) { uniforms.uPixel.value = 3.2 * pr; },
    update(dt, t) {
      uniforms.uTime.value = t;
      if (tween) {
        tween.t += dt;
        uniforms.uMorph.value = Math.min(1, tween.t / tween.duration);
        if (uniforms.uMorph.value >= 1) { const r = tween.resolve; tween = null; r(); }
      }
      const m = uniforms.uMorph.value;
      for (const gh of ghostList) {
        const on = m < 1 && m > 0.02;
        gh.g.visible = on;
        if (!on) continue;
        gh.gu.uMorph.value = Math.max(0, m - gh.lag);
        // tails are strongest mid-flight
        gh.gu.uOpacity.value = uniforms.uOpacity.value * gh.fade * Math.sin(Math.PI * m);
        gh.gu.uSizeMul.value = uniforms.uSizeMul.value * 0.85;
      }
    },
    dispose() { geo.dispose(); material.dispose(); for (const gh of ghostList) gh.g.material.dispose(); }
  };
}
