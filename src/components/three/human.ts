/**
 * One smooth human figure for the 3D views, built in code (no model file to download).
 * Limbs and trunk are tapered rods with rounded ends, melted together into a single skin, then turned into a mesh
 * ("surface nets"). Front view, about 5 units tall: top of head y≈2.1, soles y≈-2.95.
 */
import * as THREE from "three";

type P = [number, number, number];
/** A rod from a to b with radius ra at a and rb at b; `depth` below 1 flattens it front to back. */
type Rod = [a: P, b: P, ra: number, rb: number, depth?: number];

const CENTRE: Rod[] = [
  [[0, 1.84, 0.0], [0, 1.74, 0.01], 0.228, 0.222], // skull
  [[0, 1.68, 0.045], [0, 1.55, 0.085], 0.172, 0.095, 0.95], // face and chin
  [[0, 1.55, -0.02], [0, 1.24, -0.01], 0.13, 0.155], // neck
  [[-0.2, 0.94, 0], [0.2, 0.94, 0], 0.29, 0.29, 0.72], // upper chest
  [[0, 0.92, 0], [0, 0.42, 0], 0.4, 0.32, 0.64], // ribs
  [[0, 0.46, 0], [0, 0.02, 0.005], 0.31, 0.29, 0.66], // waist
  [[0, 0.06, 0], [0, -0.38, 0], 0.3, 0.38, 0.64], // lower belly
  [[-0.17, -0.45, -0.01], [0.17, -0.45, -0.01], 0.27, 0.27, 0.82], // hips
];
/** Right side of the viewer; the left is its mirror image. */
const SIDE: Rod[] = [
  [[0.08, 1.34, -0.04], [0.5, 1.13, -0.03], 0.1, 0.13], // slope of the shoulder
  [[0.5, 1.07, -0.01], [0.66, 0.84, 0], 0.185, 0.135], // shoulder
  [[0.62, 0.98, 0], [0.79, 0.28, -0.01], 0.145, 0.1], // upper arm
  [[0.79, 0.3, -0.01], [0.85, 0.05, 0], 0.1, 0.115], // elbow to forearm
  [[0.85, 0.05, 0], [0.95, -0.52, 0.04], 0.115, 0.062], // forearm to wrist
  [[0.955, -0.58, 0.045], [0.99, -0.76, 0.05], 0.088, 0.08, 0.55], // palm
  [[0.99, -0.76, 0.05], [1.01, -0.93, 0.06], 0.066, 0.042, 0.6], // fingers
  [[0.93, -0.58, 0.07], [0.875, -0.75, 0.11], 0.043, 0.032], // thumb
  [[0.2, -0.5, 0], [0.245, -1.05, 0.005], 0.235, 0.192], // upper thigh
  [[0.245, -1.05, 0.005], [0.255, -1.58, 0.005], 0.192, 0.122], // lower thigh
  [[0.257, -1.62, 0.02], [0.262, -1.72, 0.015], 0.13, 0.122], // knee
  [[0.262, -1.74, -0.015], [0.275, -2.04, -0.04], 0.12, 0.158], // calf
  [[0.275, -2.04, -0.04], [0.285, -2.74, -0.01], 0.158, 0.078], // shin to ankle
  [[0.29, -2.82, -0.03], [0.29, -2.84, 0.02], 0.085, 0.085], // heel
  [[0.29, -2.85, 0.0], [0.325, -2.9, 0.25], 0.08, 0.05], // foot
];
const mirror = ([x, y, z]: P): P => [-x, y, z];
const RODS: Rod[] = [...CENTRE, ...SIDE, ...SIDE.map(([a, b, ra, rb, d]): Rod => [mirror(a), mirror(b), ra, rb, d])];

/** Each rod's surrounding box, with a margin, so that most rods can be skipped for any given point. */
const BOXES = RODS.map(([a, b, ra, rb]) => {
  const reach = Math.max(ra, rb) + 0.11;
  return [0, 1, 2].flatMap((i) => [Math.min(a[i], b[i]) - reach, Math.max(a[i], b[i]) + reach]);
});

/** Distance to the skin: negative inside the body. Exact near the skin, which is all the mesh needs. */
function distance(x: number, y: number, z: number): number {
  let best = 1;
  for (let r = 0; r < RODS.length; r++) {
    const box = BOXES[r];
    if (x < box[0] || x > box[1] || y < box[2] || y > box[3] || z < box[4] || z > box[5]) continue;
    const [a, b, ra, rb, depth = 1] = RODS[r];
    const az = a[2] / depth;
    const zz = z / depth;
    const bx = b[0] - a[0];
    const by = b[1] - a[1];
    const bz = b[2] / depth - az;
    const len = bx * bx + by * by + bz * bz;
    const t = len ? Math.min(1, Math.max(0, ((x - a[0]) * bx + (y - a[1]) * by + (zz - az) * bz) / len)) : 0;
    const dx = x - a[0] - bx * t;
    const dy = y - a[1] - by * t;
    const dz = zz - az - bz * t;
    const d = (Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t)) * Math.min(1, depth);
    // smooth union, so joints flow into each other instead of showing seams
    const k = 0.055;
    const h = Math.max(k - Math.abs(best - d), 0) / k;
    best = Math.min(best, d) - h * h * k * 0.25;
  }
  return best;
}

const STEP = 0.043;
const MIN: P = [-1.17, -3.06, -0.47];
const MAX: P = [1.17, 2.2, 0.47];

function build(): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((MAX[i] - MIN[i]) / STEP) + 1);
  const [nx, ny, nz] = n;
  const stride = [1, nx, nx * ny];
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0, at = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, at++) field[at] = distance(MIN[0] + i * STEP, MIN[1] + j * STEP, MIN[2] + k * STEP);

  // one vertex in every cell the skin passes through
  const vertex = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const edges = corners.flatMap((_, c) => [1, 2, 4].filter((bit) => !(c & bit)).map((bit) => [c, c | bit]));
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const at = i + nx * (j + ny * k);
        const value = corners.map(([x, y, z]) => field[at + x + y * nx + z * nx * ny]);
        const inside = value.filter((v) => v < 0).length;
        if (inside === 0 || inside === 8) continue;
        const sum = [0, 0, 0];
        let count = 0;
        for (const [a, b] of edges) {
          if (value[a] < 0 === value[b] < 0) continue;
          const t = value[a] / (value[a] - value[b]);
          for (let d = 0; d < 3; d++) sum[d] += corners[a][d] + (corners[b][d] - corners[a][d]) * t;
          count++;
        }
        vertex[at] = positions.length / 3;
        positions.push(MIN[0] + (i + sum[0] / count) * STEP, MIN[1] + (j + sum[1] / count) * STEP, MIN[2] + (k + sum[2] / count) * STEP);
      }
    }
  }

  // a square of skin across every grid edge that goes from inside to outside
  const index: number[] = [];
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const at = i + nx * (j + ny * k);
        for (let d = 0; d < 3; d++) {
          const inside = field[at] < 0;
          if (inside === field[at + stride[d]] < 0) continue;
          const u = stride[(d + 1) % 3];
          const v = stride[(d + 2) % 3];
          const [a, b, c, e] = [vertex[at - u - v], vertex[at - v], vertex[at], vertex[at - u]];
          if (a < 0 || b < 0 || c < 0 || e < 0) continue;
          if (inside) index.push(a, b, c, a, c, e);
          else index.push(a, c, b, a, e, c);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

let cached: THREE.BufferGeometry | null = null;
/** The body mesh, built once and shared. */
export const humanGeometry = () => (cached ??= build());

/** Evenly spread points on the skin, with a random number per point for twinkling. */
export function humanPoints(count: number, rand: () => number): THREE.BufferGeometry {
  const mesh = humanGeometry();
  const pos = mesh.getAttribute("position");
  const index = mesh.getIndex()!;
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const load = (f: number) => corner.forEach((v, i) => v.fromBufferAttribute(pos, index.getX(f * 3 + i)));
  const running: number[] = [];
  let total = 0;
  for (let f = 0; f < index.count / 3; f++) {
    load(f);
    total += corner[1].clone().sub(corner[0]).cross(corner[2].clone().sub(corner[0])).length();
    running.push(total);
  }
  const out: number[] = [];
  const seeds: number[] = [];
  for (let p = 0; p < count; p++) {
    const target = rand() * total;
    let lo = 0;
    let hi = running.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (running[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    load(lo);
    const r = Math.sqrt(rand());
    const s = rand();
    const [a, b, c] = corner;
    out.push(a.x * (1 - r) + b.x * r * (1 - s) + c.x * r * s, a.y * (1 - r) + b.y * r * (1 - s) + c.y * r * s, a.z * (1 - r) + b.z * r * (1 - s) + c.z * r * s);
    seeds.push(rand());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
  return g;
}

/** A glow that is strongest at the edges of the body, so the outline reads clearly from any angle. */
export function skinMaterial(colour: string, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColour: { value: new THREE.Color(colour) }, uStrength: { value: strength } },
    vertexShader: `
      varying vec3 vNormal; varying vec3 vView;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColour; uniform float uStrength; varying vec3 vNormal; varying vec3 vView;
      void main(){
        float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        gl_FragColor = vec4(uColour, (0.05 + pow(edge, 2.2)) * uStrength);
      }`,
  });
}
