/** Per-point morph progress — mirrors the vertex shader. */
export function pointMorph(morph, seed, stagger) {
  const m = Math.min(1, Math.max(0, morph * (1 + stagger) - seed * stagger));
  return m * m * (3 - 2 * m);
}

/** CPU mirror of the shader's position blend (used to bake mid-morph state). */
export function blendInto(out, from, to, seeds, morph, { stagger = 0.4, swirl = 0.6 } = {}) {
  const n = seeds.length;
  for (let i = 0; i < n; i++) {
    const m = pointMorph(morph, seeds[i], stagger);
    const j = i * 3;
    const dx = to[j] - from[j]; const dy = to[j + 1] - from[j + 1];
    const arc = Math.sin(m * Math.PI) * swirl * 0.35;
    out[j] = from[j] + dx * m - dy * arc;
    out[j + 1] = from[j + 1] + dy * m + dx * arc;
    out[j + 2] = from[j + 2] + (to[j + 2] - from[j + 2]) * m;
  }
  return out;
}

export const MORPH_GLSL = /* glsl */`
float pointMorph(float morph, float seed, float stagger) {
  float m = clamp(morph * (1.0 + stagger) - seed * stagger, 0.0, 1.0);
  return m * m * (3.0 - 2.0 * m);
}
vec3 blendPos(vec3 a, vec3 b, float m, float swirl) {
  vec3 d = b - a;
  float arc = sin(m * 3.14159265) * swirl * 0.35;
  return a + d * m + vec3(-d.y, d.x, 0.0) * arc;
}
`;
