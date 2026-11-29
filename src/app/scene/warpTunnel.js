import * as THREE from 'three';

const vert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const frag = /* glsl */`
uniform float uTravel, uSpeed, uHue, uFlash, uOpacity, uAspect, uTime;
varying vec2 vUv;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
vec3 hsv(float h, float s, float v) {
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float r = length(p);
  float a = atan(p.y, p.x) / 6.28318 + 0.5;
  float depth = 0.35 / (r + 0.02);
  vec3 col = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float bins = layer == 0 ? 150.0 : 90.0;
    float id = floor(a * bins);
    float lane = fract(a * bins);
    float h = hash(id + float(layer) * 31.0);
    float width = 0.12 + 0.16 * uSpeed;
    float line = smoothstep(width, 0.0, abs(lane - 0.5) * 2.0 * (0.6 + r));
    float t = uTravel * (0.7 + h * 0.8) + h * 13.0;
    float seg = fract(depth * (0.25 + 0.15 * h) + t);
    float len = 0.12 + 0.5 * uSpeed;
    float streak = smoothstep(0.0, 0.03, seg) * (1.0 - smoothstep(0.03, len, seg));
    float live = step(0.35 - 0.25 * uSpeed, h);
    vec3 c = hsv(fract(uHue / 360.0 + h * 0.12 - 0.06), 0.42, 1.0);
    col += c * line * streak * live * smoothstep(0.02, 0.5, r) * (0.35 + 0.35 * uSpeed);
  }
  float glow = exp(-r * 6.0) * (0.25 + 0.35 * uSpeed);
  col += hsv(uHue / 360.0, 0.35, 1.0) * glow;
  col += vec3(1.0, 0.745, 0.882) * uFlash;
  gl_FragColor = vec4(col * uOpacity, 1.0);
  #include <colorspace_fragment>
}
`;

/** Full-screen warp streaks; additive over the scene. */
export function createWarpTunnel() {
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
  let flash = 0;
  return {
    object: mesh,
    uniforms,
    setSpeed(s) { uniforms.uSpeed.value = s; },
    setHue(deg) { uniforms.uHue.value = deg; },
    setOpacity(o) { uniforms.uOpacity.value = o; },
    flash(alpha = 0.15) { flash = Math.min(0.35, Math.max(flash, alpha)); },
    update(dt, t, aspect) {
      uniforms.uTime.value = t;
      uniforms.uAspect.value = aspect;
      uniforms.uTravel.value += dt * (0.25 + uniforms.uSpeed.value * 2.2);
      flash *= Math.exp(-dt * 5);
      uniforms.uFlash.value = flash;
    },
    dispose() { mesh.geometry.dispose(); mesh.material.dispose(); }
  };
}
