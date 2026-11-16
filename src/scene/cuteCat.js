import * as THREE from 'three';

/**
 * Round 19: Khao Hom's cat, sculpted as ONE smooth surface.
 *
 * The shape is a signed distance field (body, chest, paws, tail, head, cheeks,
 * muzzle, nose and ears blended with smooth unions), meshed once at load with
 * surface nets and snapped back onto the exact surface, so there are no ball
 * seams. Markings (grey tabby, white blaze / muzzle / chest / paws, pink nose,
 * ear insides and toe beans, blush) are baked per vertex; the sleepy eyes and
 * the ω mouth are drawn in the fragment shader so they stay crisp up close.
 * Fur is "shell" fur: the same mesh drawn N extra times as instances, each
 * pushed a little further out and keeping fewer strands, which gives the soft,
 * plush silhouette. Lighting is a soft studio key that follows the camera plus
 * a lavender rim, so the face always reads, whatever angle she looks from.
 *
 * Pose: sleeping loaf, faces +Z, about 17 units wide and 12 tall (as before).
 */

const HEAD = [0, 7.0, 1.6];
const HEAD_PIVOT = [0, 4.2, 0.8];
const EAR = { base: [2.75, 2.15, 0.25], tilt: 0.45, back: 0.12, r1: 1.75, r2: 0.36, h: 3.1, flat: 0.6 };

const QUALITY = {
  ultra: { cell: 0.15, layers: 16 },
  high: { cell: 0.16, layers: 14 },
  medium: { cell: 0.2, layers: 8 },
  low: { cell: 0.27, layers: 4 }
};

// ---------------------------------------------------------------- SDF pieces
const len3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c);
const len2 = (a, b) => Math.sqrt(a * a + b * b);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = len3(px / rx, py / ry, pz / rz);
  const k1 = len3(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}
function roundCone(qx, qy, qz, r1, r2, h) {
  const b = (r1 - r2) / h, a = Math.sqrt(1 - b * b);
  const lx = len2(qx, qz), ly = qy;
  const k = -b * lx + a * ly;
  if (k < 0) return len2(lx, ly) - r1;
  if (k > a * h) return len2(lx, ly - h) - r2;
  return lx * a + ly * b - r1;
}
/** head-space point → ear-local point (ear base at origin, ear axis +Y, front +Z) */
function earLocal(hx, hy, hz, side, out) {
  let x = hx - side * EAR.base[0], y = hy - EAR.base[1], z = hz - EAR.base[2];
  const a = side * EAR.tilt;             // undo the outward tilt (rotation.z = -side*tilt)
  const c = Math.cos(a), s = Math.sin(a);
  const x1 = c * x - s * y, y1 = s * x + c * y;
  const b = EAR.back;                    // undo the backwards lean (rotation.x = -back)
  const cb = Math.cos(b), sb = Math.sin(b);
  const y2 = cb * y1 - sb * z, z2 = sb * y1 + cb * z;
  out[0] = x1; out[1] = y2; out[2] = z2;
  return out;
}

const tailCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(6.2, 1.25, -3.9), new THREE.Vector3(7.5, 0.95, 0.0),
  new THREE.Vector3(6.0, 0.8, 3.3), new THREE.Vector3(3.6, 0.75, 4.75)
]);
const TAIL_PTS = tailCurve.getPoints(12).map((v) => [v.x, v.y, v.z]);

const tmp3 = [0, 0, 0];
/** returns the four sub-fields so rig weights / paint can compare them */
function catParts(x, y, z) {
  // ---- body: a bun with a flattened base
  let body = ellipsoid(x, y, z, 0, 3.6, -1.2, 7.6, 4.0, 5.6);
  body = smax(body, 0.15 - y, 0.9);
  body = smin(body, ellipsoid(x, y, z, 0, 2.7, 3.2, 4.4, 2.9, 1.9), 1.6);          // chest
  for (const side of [-1, 1]) {
    body = smin(body, ellipsoid(x, y, z, side * 1.9, 0.82, 4.2, 1.42, 0.86, 1.28), 0.6); // tucked paws
  }

  // ---- tail: tapered capsule chain
  let tail = 1e9;
  if (x > 1.2 && y < 3.5 && z > -6) {
    for (let i = 0; i < TAIL_PTS.length - 1; i++) {
      const a = TAIL_PTS[i], b = TAIL_PTS[i + 1];
      const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
      const pax = x - a[0], pay = y - a[1], paz = z - a[2];
      const h = clamp01((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz));
      const t = (i + h) / (TAIL_PTS.length - 1);
      const r = 1.02 - 0.2 * t;
      tail = Math.min(tail, len3(pax - bax * h, pay - bay * h, paz - baz * h) - r);
    }
  }

  // ---- head
  const hx = x - HEAD[0], hy = y - HEAD[1], hz = z - HEAD[2];
  let head = ellipsoid(hx, hy, hz, 0, 0, 0, 5.4, 4.25, 4.35);
  for (const side of [-1, 1]) {
    head = smin(head, ellipsoid(hx, hy, hz, side * 2.8, -1.1, 1.2, 2.35, 1.95, 2.25), 1.3); // round cheeks
    head = smin(head, ellipsoid(hx, hy, hz, side * 0.78, -1.12, 3.72, 1.15, 0.88, 0.86), 0.55); // muzzle pads
  }
  head = smin(head, ellipsoid(hx, hy, hz, 0, -1.9, 3.35, 1.2, 0.8, 0.95), 0.6);          // chin
  head = smin(head, ellipsoid(hx, hy, hz, 0, -0.32, 4.48, 0.46, 0.32, 0.3), 0.16);        // nose

  let ears = 1e9;
  if (hy > 0.8) {
    for (const side of [-1, 1]) {
      const q = earLocal(hx, hy, hz, side, tmp3);
      ears = Math.min(ears, roundCone(q[0], q[1], q[2] / EAR.flat, EAR.r1, EAR.r2, EAR.h) * EAR.flat);
    }
  }
  return { body, tail, head, ears };
}

function catSdf(x, y, z) {
  const p = catParts(x, y, z);
  const torso = smin(p.body, p.tail, 0.45);
  const head = smin(p.head, p.ears, 0.85);
  return smin(torso, head, 1.7);
}

// ---------------------------------------------------------------- meshing
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const EDGES = [];
for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);

function gradient(f, x, y, z, d0, e = 0.012) {
  const gx = f(x + e, y, z) - d0, gy = f(x, y + e, z) - d0, gz = f(x, y, z + e) - d0;
  const l = len3(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}

/** Naive surface nets with Newton snapping onto the exact surface. */
function surfaceNets(f, min, max, cell) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1;
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1;
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const field = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    field[id(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  }
  const cx = nx - 1, cy = ny - 1;
  const cellVert = new Int32Array(cx * cy * (nz - 1)).fill(-1);
  const cid = (i, j, k) => i + cx * (j + cy * k);
  const pos = [];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) {
      v[c] = field[id(i + CORNERS[c][0], j + CORNERS[c][1], k + CORNERS[c][2])];
      if (v[c] < 0) mask |= 1 << c;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += CORNERS[a][0] + t * (CORNERS[b][0] - CORNERS[a][0]);
      sy += CORNERS[a][1] + t * (CORNERS[b][1] - CORNERS[a][1]);
      sz += CORNERS[a][2] + t * (CORNERS[b][2] - CORNERS[a][2]);
      n++;
    }
    cellVert[cid(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell);
  }

  const index = [];
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)] < 0;
    if (inside !== (field[id(i + 1, j, k)] < 0)) {
      quad(cellVert[cid(i, j - 1, k - 1)], cellVert[cid(i, j, k - 1)], cellVert[cid(i, j, k)], cellVert[cid(i, j - 1, k)]);
    }
    if (inside !== (field[id(i, j + 1, k)] < 0)) {
      quad(cellVert[cid(i - 1, j, k - 1)], cellVert[cid(i, j, k - 1)], cellVert[cid(i, j, k)], cellVert[cid(i - 1, j, k)]);
    }
    if (inside !== (field[id(i, j, k + 1)] < 0)) {
      quad(cellVert[cid(i - 1, j - 1, k)], cellVert[cid(i, j - 1, k)], cellVert[cid(i, j, k)], cellVert[cid(i - 1, j, k)]);
    }
  }

  // snap onto the true surface and take normals from the field
  const count = pos.length / 3;
  const normals = new Float32Array(count * 3);
  const positions = new Float32Array(pos);
  for (let p = 0; p < count; p++) {
    let x = positions[p * 3], y = positions[p * 3 + 1], z = positions[p * 3 + 2];
    const d = f(x, y, z);
    let g = gradient(f, x, y, z, d);
    x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
    g = gradient(f, x, y, z, f(x, y, z));
    positions.set([x, y, z], p * 3);
    normals.set(g, p * 3);
  }

  // wind every triangle outward (surface nets leaves orientation to us)
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const wx = positions[c] - positions[a], wy = positions[c + 1] - positions[a + 1], wz = positions[c + 2] - positions[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    const nx2 = normals[a] + normals[b] + normals[c];
    const ny2 = normals[a + 1] + normals[b + 1] + normals[c + 1];
    const nz2 = normals[a + 2] + normals[b + 2] + normals[c + 2];
    if (fx * nx2 + fy * ny2 + fz * nz2 < 0) { const s = index[t + 1]; index[t + 1] = index[t + 2]; index[t + 2] = s; }
  }
  return { positions, normals, index };
}

// ---------------------------------------------------------------- markings
function soft(x, y, z, cx, cy, cz, rx, ry, rz, edge = 0.35) {
  const d = len3((x - cx) / rx, (y - cy) / ry, (z - cz) / rz);
  return 1 - smoothstep(1 - edge, 1, d);
}

function bakeVertex(x, y, z, nx, ny, nz) {
  const parts = catParts(x, y, z);
  const torso = smin(parts.body, parts.tail, 0.45);
  const headD = smin(parts.head, parts.ears, 0.85);
  const headW = smoothstep(-1.4, 1.4, torso - headD);
  const tailW = smoothstep(-0.25, 0.25, parts.body - parts.tail) * (1 - headW);
  const hx = x - HEAD[0], hy = y - HEAD[1], hz = z - HEAD[2];

  // ears: how much this vertex belongs to each ear, plus the pink inside
  const ear = [0, 0];
  let earPink = 0;
  [-1, 1].forEach((side, s) => {
    const q = earLocal(hx, hy, hz, side, [0, 0, 0]);
    const w = smoothstep(-0.2, 0.9, q[1]) * (len2(q[0], q[2]) < 2.6 ? 1 : 0);
    ear[s] = w * headW;
    const along = q[1] / EAR.h;
    const halfWidth = (1 - along) * 0.78;                       // inset: a grey rim frames the pink
    if (q[2] > 0.2 && along > 0.14 && along < 0.75 && Math.abs(q[0]) < halfWidth) {
      earPink = Math.max(earPink, smoothstep(0.2, 0.5, q[2]) * smoothstep(halfWidth, halfWidth * 0.55, Math.abs(q[0]))
        * smoothstep(0.14, 0.26, along));
    }
  });

  // white: chest bib, paws, muzzle, chin, blaze
  let white = 0;
  white = Math.max(white, soft(x, y, z, 0, 2.3, 4.3, 3.4, 3.0, 2.4) * smoothstep(1.2, 2.4, z));
  for (const side of [-1, 1]) white = Math.max(white, soft(x, y, z, side * 1.9, 0.8, 4.5, 1.75, 1.3, 1.6, 0.3));
  white = Math.max(white, soft(hx, hy, hz, 0, -1.3, 4.1, 2.25, 1.35, 1.7, 0.3));
  white = Math.max(white, soft(hx, hy, hz, 0, -2.3, 3.5, 1.7, 1.05, 1.6, 0.3));
  const blazeHalf = 0.32 + 0.55 * clamp01((0.2 - hy) / 1.4);   // narrow between the eyes, wider at the muzzle
  if (hz > 2.6 && hy > -0.6 && hy < 2.9) {
    white = Math.max(white, smoothstep(blazeHalf, blazeHalf * 0.55, Math.abs(hx)) * smoothstep(2.9, 2.2, hy));
  }
  white *= 1 - tailW;

  // pink: nose, ear insides, toe beans
  let pink = soft(hx, hy, hz, 0, -0.32, 4.6, 0.58, 0.42, 0.42, 0.25);
  pink = Math.max(pink, earPink * 0.7);
  for (const side of [-1, 1]) {
    for (const t of [-0.5, 0, 0.5]) pink = Math.max(pink, soft(x, y, z, side * 1.9 + t, 0.62, 5.35, 0.24, 0.2, 0.35, 0.4));
  }

  const blush = Math.max(...[-1, 1].map((side) => soft(hx, hy, hz, side * 3.05, -0.6, 3.3, 1.05, 0.7, 1.5, 0.7)));

  // tabby stripes: around the back, the "M" on the forehead, cheek lines, tail rings
  let stripe = 0;
  const theta = Math.atan2(x, z + 1.2);
  stripe = Math.max(stripe, smoothstep(0.3, 0.75, Math.sin(theta * 7.5 + Math.sin(y * 0.9) * 0.6))
    * smoothstep(1.0, 3.2, y) * smoothstep(0.7, 1.4, Math.abs(theta)) * (1 - headW) * (1 - tailW));
  if (hy > 1.0 && hz > -0.5) {
    stripe = Math.max(stripe, smoothstep(0.45, 0.85, Math.cos(hx * 3.4)) * smoothstep(1.3, 2.4, hy)
      * smoothstep(3.4, 1.8, Math.abs(hx)) * headW * (1 - ear[0] - ear[1]));
  }
  if (Math.abs(hx) > 3.0 && hy > -1.6 && hy < 1.4 && hz > -1) {
    stripe = Math.max(stripe, smoothstep(0.5, 0.85, Math.sin(hy * 3.3 + 0.8)) * smoothstep(3.0, 4.2, Math.abs(hx)) * headW);
  }
  if (hz < 0.5 && hy > -1) {
    stripe = Math.max(stripe, smoothstep(0.45, 0.85, Math.sin(Math.atan2(hx, -hz) * 6)) * smoothstep(-0.5, -2.0, hz) * headW * (1 - ear[0] - ear[1]));
  }
  if (tailW > 0) {
    let best = 1e9, bt = 0;
    for (let i = 0; i < TAIL_PTS.length; i++) {
      const p = TAIL_PTS[i]; const d = len3(x - p[0], y - p[1], z - p[2]);
      if (d < best) { best = d; bt = i / (TAIL_PTS.length - 1); }
    }
    stripe = Math.max(stripe, smoothstep(0.2, 0.7, Math.sin(bt * Math.PI * 7)) * tailW);
  }
  stripe *= (1 - white) * (1 - pink);

  // fur length: short on the face, nose and ears; fluffy chest and cheeks
  let fur = 1;
  const face = headW * smoothstep(2.4, 3.4, hz) * smoothstep(3.4, 2.4, Math.abs(hx)) * smoothstep(2.6, 1.6, hy);
  fur = THREE.MathUtils.lerp(fur, 0.32, face);
  fur = THREE.MathUtils.lerp(fur, 0.45, Math.max(ear[0], ear[1]));
  fur = THREE.MathUtils.lerp(fur, 0.12, pink);
  fur = Math.max(fur, 1.25 * soft(x, y, z, 0, 3.0, 3.8, 3.4, 2.4, 2.0, 0.6) * (1 - headW));
  fur = Math.max(fur, 1.2 * Math.max(...[-1, 1].map((side) => soft(hx, hy, hz, side * 4.2, -1.4, 1.4, 1.6, 1.5, 2.2, 0.6))));

  // cavity occlusion from the field itself (cheap, smooth, baked once)
  let occ = 0;
  for (const [h, w] of [[0.35, 1.0], [0.9, 0.5], [1.8, 0.25]]) {
    occ += w * Math.max(0, h - catSdf(x + nx * h, y + ny * h, z + nz * h)) / h;
  }
  const ao = 1 - clamp01(occ * 0.55);

  return { white, pink, blush, stripe, headW, earL: ear[0], earR: ear[1], fur, ao };
}

function strandTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.random() * 255;
    data.set([v, v, v, 255], i * 4);
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- shading
const vertexShader = /* glsl */ `
  attribute vec4 aPaint;   // white, pink, blush, stripe
  attribute vec4 aRig;     // headW, earL, earR, furLen
  attribute float aAO;
  uniform float uLayers, uFurLen, uHeadRot, uEarL, uEarR;
  uniform vec3 uHeadPivot, uEarPivotL, uEarPivotR;
  varying vec3 vRest, vObjN, vNormalV, vViewPos;
  varying vec4 vPaint;
  varying float vShell, vAO;

  mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }

  void main() {
    float shell = uLayers > 0.0 ? float(gl_InstanceID) / uLayers : 0.0;
    vec3 p = position;
    vec3 n = normal;
    mat3 rl = rotX(-uEarL * aRig.y); p = rl * (p - uEarPivotL) + uEarPivotL; n = rl * n;
    mat3 rr = rotX(-uEarR * aRig.z); p = rr * (p - uEarPivotR) + uEarPivotR; n = rr * n;
    mat3 rh = rotZ(uHeadRot * aRig.x); p = rh * (p - uHeadPivot) + uHeadPivot; n = rh * n;
    float len = shell * uFurLen * aRig.w;
    p += n * len;
    p.y -= len * shell * 0.18;          // tips droop a little

    vRest = position;
    vObjN = normal;
    vPaint = aPaint;
    vShell = shell;
    vAO = aAO;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vViewPos = mv.xyz;
    vNormalV = normalize(normalMatrix * n);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uStrands;
  uniform float uStrandScale, uOpacity, uLayers;
  uniform vec3 uHead, uBase, uDark, uWhite, uPink, uBlush, uInk, uKey, uSky, uGround, uRim;
  varying vec3 vRest, vObjN, vNormalV, vViewPos;
  varying vec4 vPaint;
  varying float vShell, vAO;

  float arcInk(vec2 q, vec2 c, float r, float w) {
    vec2 d = q - c;                                          // ∪: lower half-circle, round end caps
    float dist = d.y <= 0.0 ? abs(length(d) - r) : min(length(d - vec2(-r, 0.0)), length(d - vec2(r, 0.0)));
    float fw = fwidth(dist) * 1.2 + 1e-4;
    return 1.0 - smoothstep(w - fw, w + fw, dist);
  }

  void main() {
    if (vShell > 0.0) {
      vec3 an = abs(vObjN);
      vec2 uv = an.x > an.y && an.x > an.z ? vRest.zy : (an.y > an.z ? vRest.xz : vRest.xy);
      float strand = texture2D(uStrands, uv * uStrandScale).r;
      if (strand < 0.1 + vShell * 0.82) discard;
    }

    vec3 col = uBase;
    col = mix(col, uDark, vPaint.w * 0.85);
    col = mix(col, uWhite, vPaint.x);
    col = mix(col, uPink, vPaint.y);
    col = mix(col, uBlush, vPaint.z * 0.55);

    // sleepy closed eyes and the little ω mouth, drawn on the face
    vec3 q = vRest - uHead;
    if (q.z > 2.4) {
      float ink = 0.0;
      ink = max(ink, arcInk(q.xy, vec2(-1.95, 0.78), 0.7, 0.12));
      ink = max(ink, arcInk(q.xy, vec2(1.95, 0.78), 0.7, 0.12));
      ink = max(ink, arcInk(q.xy, vec2(-0.37, -0.93), 0.37, 0.075));
      ink = max(ink, arcInk(q.xy, vec2(0.37, -0.93), 0.37, 0.075));
      // short philtrum line from nose to mouth
      float ph = abs(q.x);
      float fw = fwidth(ph) * 1.2 + 1e-4;
      ink = max(ink, (1.0 - smoothstep(0.06 - fw, 0.06 + fw, ph)) * step(-0.95, q.y) * step(q.y, -0.6));
      col = mix(col, uInk, ink);
    }

    vec3 N = normalize(vNormalV);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(-vViewPos);
    vec3 L = normalize(vec3(-0.35, 0.72, 0.6));
    float diff = clamp((dot(N, L) + 0.5) / 1.5, 0.0, 1.0);
    vec3 amb = mix(uGround, uSky, N.y * 0.5 + 0.5);
    float rootShade = uLayers > 0.0 ? mix(0.7, 1.0, vShell) : 1.0;
    float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);
    vec3 lit = col * (amb + uKey * diff) * rootShade * mix(0.55, 1.0, vAO);
    lit += uRim * rim * (0.35 + 0.65 * vShell) * vAO;
    gl_FragColor = vec4(min(lit, vec3(0.95)), uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCuteCat({ quality = 'high' } = {}) {
  const q = QUALITY[quality] || QUALITY.high;
  const group = new THREE.Group();
  group.name = 'khaoHomCat';

  const { positions, normals, index } = surfaceNets(catSdf, [-8.9, -0.6, -7.4], [9.3, 13.4, 7.3], q.cell);
  const count = positions.length / 3;
  const paint = new Float32Array(count * 4);
  const rig = new Float32Array(count * 4);
  const ao = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const b = bakeVertex(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2], normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
    paint.set([b.white, b.pink, b.blush, b.stripe], i * 4);
    rig.set([b.headW, b.earL, b.earR, b.fur], i * 4);
    ao[i] = b.ao;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  geometry.setAttribute('aRig', new THREE.BufferAttribute(rig, 4));
  geometry.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geometry.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius += 0.6;

  const strands = strandTexture();
  const earPivot = (side) => {
    const v = new THREE.Vector3(side * EAR.base[0], EAR.base[1], EAR.base[2]);
    return v.add(new THREE.Vector3(...HEAD));
  };
  const c = (hex) => new THREE.Color(hex);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uLayers: { value: q.layers },
      uFurLen: { value: 0.34 },
      uHeadRot: { value: 0 },
      uEarL: { value: 0 },
      uEarR: { value: 0 },
      uHeadPivot: { value: new THREE.Vector3(...HEAD_PIVOT) },
      uEarPivotL: { value: earPivot(-1) },
      uEarPivotR: { value: earPivot(1) },
      uHead: { value: new THREE.Vector3(...HEAD) },
      uStrands: { value: strands },
      uStrandScale: { value: 0.3 },
      uOpacity: { value: 1 },
      uBase: { value: c(0x9b9ca3) },
      uDark: { value: c(0x5c5d66) },
      uWhite: { value: c(0xfbf8f3) },
      uPink: { value: c(0xf2a5b4) },
      uBlush: { value: c(0xff8fae) },
      uInk: { value: c(0x2e2630) },
      uKey: { value: c(0xfff1e2).multiplyScalar(1.1) },
      uSky: { value: c(0xdcdff0).multiplyScalar(0.55) },
      uGround: { value: c(0x6a6070).multiplyScalar(0.3) },
      uRim: { value: c(0xc9b6ff).multiplyScalar(0.42) }
    }
  });

  const pose = new THREE.Group();      // sits the loaf on its base, centred like the old cat
  pose.scale.setScalar(1.3);
  pose.position.y = -5.4 * 1.3;
  group.add(pose);
  const breathe = new THREE.Group();
  pose.add(breathe);

  const cat = new THREE.InstancedMesh(geometry, material, q.layers + 1);
  const identity = new THREE.Matrix4();
  for (let i = 0; i <= q.layers; i++) cat.setMatrixAt(i, identity);
  cat.frustumCulled = false;
  cat.raycast = () => {};
  breathe.add(cat);

  // whiskers ride on the head pivot so they sway with the head
  const headPivot = new THREE.Group();
  headPivot.position.set(...HEAD_PIVOT);
  breathe.add(headPivot);
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
  const whiskerGeo = new THREE.CylinderGeometry(0.03, 0.012, 3.4, 4);
  whiskerGeo.translate(0, 1.7, 0);
  for (const side of [-1, 1]) {
    for (const k of [0, 1]) {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(HEAD[0] + side * 1.55 - HEAD_PIVOT[0], HEAD[1] - 1.0 - k * 0.38 - HEAD_PIVOT[1], HEAD[2] + 4.35 - HEAD_PIVOT[2]);
      w.rotation.z = -side * (Math.PI / 2 - 0.1 + k * 0.24);   // fan: upper one tilts up, lower one down
      w.rotation.y = side * 0.2;                                // sweep back a little
      w.raycast = () => {};
      headPivot.add(w);
    }
  }

  // keep setStageDimmed() working: it writes material.opacity on every child
  cat.onBeforeRender = () => {
    material.uniforms.uOpacity.value = material.opacity;
  };

  let twitchAt = 3;
  let twitchEar = 0;
  return {
    group,
    update(delta, time, reducedMotion = false) {
      if (reducedMotion) return;
      breathe.scale.y = 1 + Math.sin(time * 1.6) * 0.018;
      const sway = Math.sin(time * 0.6) * 0.045;
      material.uniforms.uHeadRot.value = sway;
      headPivot.rotation.z = sway;
      if (time > twitchAt) {
        const t = time - twitchAt;
        const flick = Math.sin(Math.min(1, t / 0.32) * Math.PI) * 0.4;
        material.uniforms[twitchEar ? 'uEarR' : 'uEarL'].value = flick;
        if (t > 0.32) {
          material.uniforms.uEarL.value = 0;
          material.uniforms.uEarR.value = 0;
          twitchAt = time + 3 + Math.random() * 4;
          twitchEar = Math.random() < 0.5 ? 0 : 1;
        }
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      strands.dispose();
      whiskerMat.dispose();
      whiskerGeo.dispose();
    }
  };
}
