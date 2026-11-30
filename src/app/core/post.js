import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** Final pass: soft highlight roll-off that keeps hue, so dense stardust stays pink/lilac, not flat white. */
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uKnee: { value: 0.72 } },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uKnee; varying vec2 vUv;
    void main() {
      vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0);
      float m = max(max(c.r, c.g), c.b);
      if (m > uKnee) {
        float f = uKnee + (1.0 - uKnee) * (1.0 - exp(-(m - uKnee) / (1.0 - uKnee) * 0.7));
        c *= f / m;
      }
      gl_FragColor = vec4(c, 1.0);
    }`
};

const BLOOM = {
  low: null,
  medium: { strength: 0.5, radius: 0.45, threshold: 0.86 },
  high: { strength: 0.55, radius: 0.5, threshold: 0.85 },
  ultra: { strength: 0.55, radius: 0.5, threshold: 0.85 }
};

/**
 * World (layer 0) goes through bloom; overlay actors (layer 1, the cat) are drawn crisp on top.
 * Low tier skips bloom entirely. Exposes the composer-like API the frame governor expects.
 */
export function createPost({ renderer, scene, camera, tier }) {
  const cfg = BLOOM[tier] ?? BLOOM.medium;
  let composer = null; let bloom = null;
  const size = new THREE.Vector2(innerWidth, innerHeight);

  const drawOverlay = () => {
    renderer.clearDepth();
    camera.layers.set(1);
    renderer.render(scene, camera);
    camera.layers.set(0);
  };

  if (cfg) {
    // The world is composed in display (sRGB) space, exactly as when drawn straight to the screen:
    // every layer-0 shader writes display colour itself (toDisplay / stardust), additive stardust sums
    // display values, and the last pass copies to the screen unchanged. Bloom only adds glow on top.
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, rt);
    composer.renderToScreen = true;
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), cfg.strength, cfg.radius, cfg.threshold);
    composer.addPass(bloom);
    composer.addPass(new ShaderPass(FinishShader));
  }

  return {
    get enabled() { return !!composer; },
    bloom,
    render() {
      renderer.clear();
      camera.layers.set(0);
      if (composer) composer.render(); else renderer.render(scene, camera);
      drawOverlay();
    },
    setSize(w, h) {
      size.set(w, h);
      if (!composer) return;
      composer.setSize(w, h); // UnrealBloomPass already blurs at half size internally
    },
    setPixelRatio(pr) { composer?.setPixelRatio(pr); },
    /** Temporarily change glow, e.g. stronger for the supernova. */
    setStrength(k) { if (bloom) bloom.strength = cfg.strength * k; }
  };
}
