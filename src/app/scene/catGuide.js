import * as THREE from 'three';
import { createClayCat } from './clayCat.js';
import { createTapCounter } from '../logic/taps.js';
import { CAT_LINES } from '../content.js';

const helmetVert = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const helmetFrag = /* glsl */`
uniform float uOpacity;
varying vec3 vN; varying vec3 vV;
void main() {
  float f = pow(1.0 - abs(dot(vN, vV)), 2.4);
  vec3 rim = mix(vec3(1.0, 0.72, 0.86), vec3(0.79, 0.71, 1.0), vN.y * 0.5 + 0.5);
  float spec = pow(max(dot(reflect(-vV, vN), normalize(vec3(-0.4, 0.7, 0.6))), 0.0), 40.0);
  float a = (0.05 + f * 0.75 + spec * 0.9) * uOpacity;
  gl_FragColor = vec4(rim * (0.3 + f) + spec, a);
}`;

const CAT_SCALE = 0.25;           // clay cat head radius ≈ 1.18 × this
const HELMET_R = 0.38;
const DEPTH = 6;

/**
 * Astronaut cat that lives in camera space and guides with one-line bubbles.
 * Chapters call: enter(), leave(), pointAt(worldPos), home(), hit(ndc), say(text).
 */
export function createCatGuide({ tier, ui, sfx, camera }) {
  const cat = createClayCat({ scale: CAT_SCALE, quality: tier === 'low' ? 'low' : 'high' });
  const root = new THREE.Group();          // camera-space anchor (position animates)
  const body = new THREE.Group();          // float + flip
  root.add(body);
  body.add(cat.group);
  cat.group.rotation.y = 0.28;

  const helmetU = { uOpacity: { value: 1 } };
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(HELMET_R, 40, 28),
    new THREE.ShaderMaterial({ vertexShader: helmetVert, fragmentShader: helmetFrag, uniforms: helmetU, transparent: true, depthWrite: false })
  );
  helmet.renderOrder = 5;
  const helmetHome = new THREE.Vector3(0.015, 0.07, 0.03);
  helmet.position.copy(helmetHome);
  body.add(helmet);
  root.visible = false;
  root.traverse((o) => { o.renderOrder = o === helmet ? 21 : 20; o.layers.set(1); });
  camera.add(root);

  const pos = new THREE.Vector3(); const target = new THREE.Vector3();
  let homeSpot = new THREE.Vector3();
  let homeDrop = 0;
  let peeking = false; let idleT = 0; let hop = null;
  const peekSpot = () => computeHome().clone().add(new THREE.Vector3(-0.28, -0.82, 0));
  let move = null; let flip = null; let helmetOff = null;
  const taps = createTapCounter({ n: 5, windowMs: 2500 });
  const tmp = new THREE.Vector3();

  function visibleHalf() {
    const h = Math.tan((camera.fov * Math.PI) / 360) * DEPTH;
    return { w: h * camera.aspect, h };
  }
  function computeHome() {
    const { w, h } = visibleHalf();
    homeSpot = new THREE.Vector3(-w + 0.66, -h + 1.55 - homeDrop, -DEPTH);
    return homeSpot;
  }
  function glide(to, duration = 1.2) {
    return new Promise((resolve) => { move = { from: pos.clone(), to: to.clone(), t: 0, duration, resolve }; });
  }
  function toScreen(v) {
    tmp.copy(v).applyMatrix4(camera.matrixWorld).project(camera);
    return [(tmp.x * 0.5 + 0.5) * innerWidth, (-tmp.y * 0.5 + 0.5) * innerHeight];
  }

  return {
    object: root,
    get visible() { return root.visible; },
    async enter() {
      computeHome(); peeking = false; idleT = 0;
      root.visible = true;
      pos.copy(homeSpot).add(new THREE.Vector3(0, -2.5, 0));
      root.position.copy(pos);
      await glide(homeSpot, 1.4);
    },
    async leave() {
      await glide(pos.clone().add(new THREE.Vector3(0, -3, 0)), 1);
      root.visible = false;
      ui.hush();
    },
    home() { return glide(computeHome(), 1.0); },
    /** Sit lower than usual (e.g. under the passcode keypad); 0 restores. */
    setHomeDrop(v) { homeDrop = v; return root.visible ? glide(computeHome(), 0.8) : Promise.resolve(); },
    /** Glide beside a world-space point so the cat "shows" it. */
    pointAt(worldPos) {
      camera.updateMatrixWorld();
      target.copy(worldPos).applyMatrix4(camera.matrixWorldInverse);
      const k = DEPTH / Math.max(0.1, -target.z);
      const spot = new THREE.Vector3(target.x * k - 0.55, target.y * k - 0.75, -DEPTH);
      const { w, h } = visibleHalf();
      spot.x = Math.max(-w + 0.5, Math.min(w - 0.5, spot.x));
      spot.y = Math.max(-h + 0.6, Math.min(h - 1.2, spot.y));
      return glide(spot, 1.1);
    },
    say(text, opts) { idleT = 0; ui.say(text, opts); },
    /** Happy goodbye: three little hops with a wiggle. */
    wave() { hop = { t: 0 }; },
    /** Screen hit test (NDC); counts taps for the easter egg. */
    hit(ndcX, ndcY) {
      if (!root.visible) return false;
      camera.updateMatrixWorld();
      tmp.copy(root.position).applyMatrix4(camera.matrixWorld).project(camera);
      const r = 0.55 / DEPTH / Math.tan((camera.fov * Math.PI) / 360);
      const dx = (ndcX - tmp.x) * camera.aspect; const dy = ndcY - tmp.y;
      const isHit = Math.hypot(dx, dy) < r;
      if (isHit && peeking) { peeking = false; idleT = -2; glide(computeHome(), 0.6); }
      if (isHit && taps.tap() && !flip) {
        flip = { t: 0 };
        sfx.meow();
        ui.say(CAT_LINES.meow, { ms: 1500 });
        helmetOff = { t: 0 };
      }
      return isHit;
    },
    update(dt, t) {
      cat.update(dt, t);
      if (move) {
        move.t += dt;
        const k = Math.min(1, move.t / move.duration); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        pos.lerpVectors(move.from, move.to, e);
        if (k >= 1) { const r = move.resolve; move = null; r(); }
      }
      // shy guide: after talking it slips half out of view in the corner, and pops back out to talk
      if (root.visible && !move) {
        if (ui.talking) {
          idleT = 0;
          if (peeking) { peeking = false; glide(computeHome(), 0.6); }
        } else if (!peeking && (idleT += dt) > 2.2) { peeking = true; glide(peekSpot(), 0.9); }
      }
      root.position.copy(pos);
      body.position.y = Math.sin(t * 1.3) * 0.05;
      body.rotation.z = Math.sin(t * 0.7) * 0.08;
      if (hop) {
        hop.t += dt;
        const k = hop.t / 1.8;
        body.position.y += Math.abs(Math.sin(k * Math.PI * 3)) * 0.18 * (1 - k);
        body.rotation.z += Math.sin(hop.t * 14) * 0.18 * (1 - k);
        if (k >= 1) hop = null;
      }
      if (flip) {
        flip.t += dt;
        const k = Math.min(1, flip.t / 0.9);
        body.rotation.x = (1 - Math.cos(k * Math.PI)) * Math.PI;
        if (k >= 1) { body.rotation.x = 0; flip = null; }
      }
      if (helmetOff) {
        helmetOff.t += dt;
        const ht = helmetOff.t;
        if (ht < 4) {
          helmet.position.set(helmetHome.x + ht * 0.25, helmetHome.y + ht * 0.45, helmetHome.z);
          helmet.rotation.z = ht * 1.4;
          helmetU.uOpacity.value = 1;
        } else if (ht < 5.2) {
          const k = (ht - 4) / 1.2;
          helmet.position.lerpVectors(new THREE.Vector3(helmetHome.x + 1, helmetHome.y + 1.8, helmetHome.z), helmetHome, k * k * (3 - 2 * k));
          helmet.rotation.z = (1 - k) * 5.6;
        } else { helmet.position.copy(helmetHome); helmet.rotation.z = 0; helmetOff = null; }
      }
      if (root.visible) {
        const [sx, sy] = toScreen(root.position.clone().add(new THREE.Vector3(0, 0.48, 0)));
        ui.anchorBubble(sx, sy - 8);
      }
    },
    onResize() { if (!move && root.visible) { pos.copy(peeking ? peekSpot() : computeHome()); } }
  };
}
