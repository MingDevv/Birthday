import * as THREE from 'three';

const vert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const frag = /* glsl */`
vec3 toDisplay(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
uniform float uT, uAspect;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float r = length(p);
  float R = uT * 1.25;
  float w = 0.05 + uT * 0.12;
  float ring = exp(-pow((r - R) / w, 2.0)) * (1.0 - uT);
  float ring2 = exp(-pow((r - R * 0.62) / (w * 0.6), 2.0)) * (1.0 - uT) * 0.6;
  float core = exp(-r * 7.0) * (1.0 - smoothstep(0.0, 0.6, uT)) * 1.2;
  vec3 pink = vec3(1.0, 0.72, 0.86); vec3 lav = vec3(0.79, 0.71, 1.0); vec3 warm = vec3(1.0, 0.88, 0.72);
  vec3 col = mix(pink, lav, clamp(r * 1.6, 0.0, 1.0)) * ring + lav * ring2 + warm * core;
  gl_FragColor = vec4(col * 0.85, 1.0);
  gl_FragColor.rgb = toDisplay(gl_FragColor.rgb); // display-space, same with or without bloom
}`;

/** Pink-lavender shockwave (never white) + optional camera shake. */
export function createSupernova({ camera, loop }) {
  const u = { uT: { value: 1 }, uAspect: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false;
  return {
    object: mesh,
    play({ reducedMotion = false, duration = 1.8 } = {}) {
      mesh.visible = true;
      const base = camera.position.clone();
      return new Promise((resolve) => {
        let t = 0;
        const off = loop.onFrame((dt) => {
          t += dt;
          const k = Math.min(1, t / duration);
          u.uT.value = k; u.uAspect.value = camera.aspect;
          if (!reducedMotion && t < 0.5) {
            const a = 0.04 * (1 - t / 0.5);
            camera.position.set(base.x + (Math.random() - 0.5) * 2 * a, base.y + (Math.random() - 0.5) * 2 * a, base.z);
          } else camera.position.copy(base);
          if (k >= 1) { off(); mesh.visible = false; camera.position.copy(base); resolve(); }
        });
      });
    },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); }
  };
}
