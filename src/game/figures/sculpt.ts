/**
 * Character sculpting toolkit. Figures are modelled whole, in metres, standing in a neutral pose facing +Z
 * (the figure's left is +X), then merged into one skinned geometry. Each vertex carries its own colour and
 * (glow, roughness, metalness) so a full character is a single draw call.
 */
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];

/* ---------- skeleton ---------- */

export const BONES = [
  'pelvis', 'chest', 'head',
  'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
  'tailL', 'tailL2', 'tailR', 'tailR2', 'pony', 'pony2',
] as const;
export type Bone = (typeof BONES)[number];
const INDEX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<Bone, number>;

/** Joint layout. Defaults: a 1.85 m athletic adult, 7.8 heads tall. */
export interface Frame {
  hipX: number; hipY: number; kneeX: number; kneeY: number; ankleX: number; ankleY: number;
  shX: number; shY: number; elX: number; elY: number; wrX: number; wrY: number;
  waistY: number; neckY: number; ponyY: number; ponyZ: number;
}
export const frame = (o: Partial<Frame> = {}): Frame => ({
  hipX: 0.095, hipY: 0.96, kneeX: 0.115, kneeY: 0.52, ankleX: 0.125, ankleY: 0.1,
  shX: 0.2, shY: 1.5, elX: 0.238, elY: 1.205, wrX: 0.256, wrY: 0.955,
  waistY: 1.08, neckY: 1.58, ponyY: 1.8, ponyZ: -0.1, ...o,
});

/** Returns [bone, weight, other bone]. */
export type Skin = Bone | ((x: number, y: number, z: number) => [Bone, number, Bone]);
const ss = THREE.MathUtils.smoothstep;
export const skins = (f: Frame) => ({
  arm: ((_x, y) => (y < f.wrY + 0.03 ? ['foreL', ss(y, f.wrY - 0.02, f.wrY + 0.03), 'handL'] : ['armL', ss(y, f.elY - 0.05, f.elY + 0.05), 'foreL'])) as Skin,
  leg: ((_x, y) => (y > f.kneeY + 0.12
    ? ['pelvis', ss(y, f.hipY - 0.07, f.hipY + 0.07), 'thighL']
    : y > f.ankleY + 0.1 ? ['thighL', ss(y, f.kneeY - 0.07, f.kneeY + 0.07), 'shinL'] : ['shinL', ss(y, f.ankleY - 0.02, f.ankleY + 0.06), 'footL'])) as Skin,
  torso: ((_x, y) => (y > f.neckY - 0.06 ? ['head', ss(y, f.neckY - 0.03, f.neckY + 0.05), 'chest'] : ['chest', ss(y, f.waistY - 0.07, f.waistY + 0.09), 'pelvis'])) as Skin,
  tail: ((_x, y) => (y > 0.62 ? ['pelvis', ss(y, 0.8, 1.02), 'tailL'] : ['tailL', ss(y, 0.4, 0.66), 'tailL2'])) as Skin,
  pony: ((_x, y) => ['pony', ss(y, f.ponyY - 0.36, f.ponyY - 0.14), 'pony2']) as Skin,
});

export class Skeleton {
  readonly b = {} as Record<Bone, THREE.Bone>;
  readonly list: THREE.Bone[];
  constructor(readonly f: Frame) {
    this.list = BONES.map((name) => { const b = new THREE.Bone(); b.name = name; this.b[name] = b; return b; });
    const b = this.b;
    const put = (n: Bone, parent: Bone | null, x: number, y: number, z = 0) => {
      const w = new THREE.Vector3(x, y, z);
      if (parent) {
        b[parent].add(b[n]);
        w.sub(b[parent].userData.w as THREE.Vector3);
      }
      b[n].position.copy(w);
      b[n].userData.w = new THREE.Vector3(x, y, z);
    };
    put('pelvis', null, 0, f.hipY + 0.03);
    put('chest', 'pelvis', 0, f.waistY);
    put('head', 'chest', 0, f.neckY, -0.01);
    put('pony', 'head', 0, f.ponyY, f.ponyZ);
    put('pony2', 'pony', 0, f.ponyY - 0.25, f.ponyZ - 0.06);
    for (const [s, k] of [['L', 1], ['R', -1]] as const) {
      put(`arm${s}`, 'chest', k * f.shX, f.shY);
      put(`fore${s}`, `arm${s}`, k * f.elX, f.elY);
      put(`hand${s}`, `fore${s}`, k * f.wrX, f.wrY);
      put(`thigh${s}`, 'pelvis', k * f.hipX, f.hipY);
      put(`shin${s}`, `thigh${s}`, k * f.kneeX, f.kneeY);
      put(`foot${s}`, `shin${s}`, k * f.ankleX, f.ankleY);
      put(`tail${s}`, 'pelvis', k * 0.1, 1.0, -0.08);
      put(`tail${s}2`, `tail${s}`, k * 0.14, 0.56, -0.16);
    }
  }
}

export interface FigureAsset { geometry: THREE.BufferGeometry; frame: Frame; pearl: boolean; height: number }

/** One posable copy of a figure. Geometry is shared; bones and material are its own. */
export class Figure {
  readonly root = new THREE.Group();
  readonly sk: Skeleton;
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshStandardMaterial;
  /** x: glow multiplier, yzw: additive flash colour. */
  readonly fx = new THREE.Vector4(1, 0, 0, 0);
  constructor(readonly asset: FigureAsset) {
    this.sk = new Skeleton(asset.frame);
    this.mat = characterMaterial(asset.pearl, this.fx);
    this.mesh = new THREE.SkinnedMesh(asset.geometry, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.add(this.sk.b.pelvis);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.sk.list));
    this.root.add(this.mesh);
  }
  /**
   * A reflection of this figure in the plane y = 0. It shares the skeleton, so it copies every pose for the
   * price of one more draw call. Add the returned mesh to the scene root.
   */
  reflection(): THREE.SkinnedMesh {
    const mat = characterMaterial(this.asset.pearl, this.fx, true);
    const m = new THREE.SkinnedMesh(this.asset.geometry, mat);
    m.bindMode = THREE.DetachedBindMode;
    m.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    m.scale.y = -1;
    m.frustumCulled = false;
    return m;
  }
  dispose() { this.root.removeFromParent(); this.mesh.skeleton.dispose(); this.mat.dispose(); }
}

/* ---------- material ---------- */

/**
 * Dark PBR with per-vertex roughness and metalness, fine fabric weave and wear, and a view-space rim:
 * cool light catches the left edge of every silhouette and magenta the right.
 */
export function characterMaterial(pearl: boolean, fx = new THREE.Vector4(1, 0, 0, 0), mirror = false): THREE.MeshStandardMaterial {
  const base = { vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 2.1, side: THREE.DoubleSide, toneMapped: false } as const;
  const mat = pearl
    ? new THREE.MeshPhysicalMaterial({ ...base, color: '#bcc3cc', envMapIntensity: 0.9, clearcoat: 0.7, clearcoatRoughness: 0.14 })
    : new THREE.MeshStandardMaterial(base);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFx = { value: fx };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSurf;\nvarying vec3 vSurf;\nvarying vec3 vBind;\nvarying float vDeep;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vBind = position;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDeep = (modelMatrix * vec4(transformed, 1.)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec4 uFx; varying vec3 vSurf; varying vec3 vBind; varying float vDeep;
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <roughnessmap_fragment>', `float pzWear = n3(vBind * 26.) * .6 + n3(vBind * 90.) * .4;
float roughnessFactor = clamp(vSurf.y + (pzWear - .5) * .22, .08, 1.);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ // Cloth weave and creases, faded out before it can shimmer in the distance.
  float cloth = smoothstep(.42, .55, vSurf.y) * step(.4, vSurf.z);
  float px = length(fwidth(vBind)) * 260.; float k = cloth * (1. - smoothstep(.5, 1.6, px));
  if (k > .01) { vec3 q = vBind * 260.; float a = n3(q); normal = normalize(normal + k * .32 * vec3(a - n3(q + vec3(1.,0.,0.)), a - n3(q + vec3(0.,1.,0.)), 0.)); }
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 vv = normalize(vViewPosition); float fr = pow(1. - clamp(dot(normal, vv), 0., 1.), 4.2);
  float up = .55 + .45 * normal.y;
  vec3 rim = vec3(.10,.62,1.) * smoothstep(.05, .95, -normal.x) * 1.15 + vec3(1.,.10,.72) * smoothstep(.05, .95, normal.x) * .85 + vec3(.2,.3,.6) * .25;
  totalEmissiveRadiance += rim * fr * up * (vSurf.z > .4 ? .42 : .14) * step(vSurf.y, .66);
  totalEmissiveRadiance += vColor.rgb * vSurf.x * uFx.x + uFx.yzw * (.03 + fr); }`);
    // Reflections sink into the dark with depth.
    if (mirror) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= 1.15 * exp(vDeep * .9);');
  };
  mat.customProgramCacheKey = () => (pearl ? 'fig-pearl' : 'fig') + (mirror ? '-mirror' : '');
  return mat;
}

/* ---------- surfaces ---------- */

export interface Surf { c: string; glow?: number; r?: number; m?: number }
export const MAT = {
  cloth: { c: '#0b0d14', r: 0.55, m: 0.7 },
  cloth2: { c: '#141824', r: 0.52, m: 0.7 },
  armor: { c: '#141824', r: 0.38, m: 0.7 },
  plate: { c: '#1b2030', r: 0.35, m: 0.75 },
  black: { c: '#0a0c12', r: 0.36, m: 0.7 },
  gloss: { c: '#0a0c12', r: 0.2, m: 0.75 },
  steel: { c: '#7e889c', r: 0.3, m: 0.92 },
  gun: { c: '#343b4d', r: 0.34, m: 0.88 },
  hair: { c: '#0b0a12', r: 0.36, m: 0.45 },
  skin: { c: '#94583f', r: 0.52, m: 0.02 },
  sole: { c: '#07080c', r: 0.6, m: 0.4 },
} satisfies Record<string, Surf>;
export const neon = (c: string, glow = 2.8): Surf => ({ c, glow, r: 0.4, m: 0 });

/* ---------- geometry ---------- */

export interface Ring { y: number; rx: number; zf: number; zb?: number; x?: number; z?: number; /** 2 = ellipse, higher = squarer */ e?: number }
type Radial = (angle: number, y: number) => number;
export interface LoftOpts { seg?: number; sub?: number; cap?: boolean; arc?: V2; bump?: Radial }

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Global tessellation scale; enemies are built coarser than the menu figures. */
let Q = 1;
export const setDetail = (q: number) => { Q = q; };

/** Smooth anatomical volume through a stack of horizontal super-elliptic rings. Angle 0 is +X, 90 degrees is front. */
export function loft(rings: Ring[], o: LoftOpts = {}): THREE.BufferGeometry {
  const seg = Math.max(8, Math.round((o.seg ?? 26) * Q));
  const sub = Math.max(1, Math.round((o.sub ?? 4) * Q));
  const [a0, a1] = o.arc ?? [0, Math.PI * 2];
  const closed = !o.arc;
  const pos: number[] = [];
  const idx: number[] = [];
  const g = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))];
  const rows = (rings.length - 1) * sub + 1;
  const cols = closed ? seg : seg + 1;
  for (let j = 0; j < rows; j++) {
    const i = Math.min(rings.length - 2, Math.floor(j / sub));
    const t = j / sub - i;
    const v = (k: (r: Ring) => number) => cr(k(g(i - 1)), k(g(i)), k(g(i + 1)), k(g(i + 2)), t);
    const y = v((r) => r.y);
    const rx = Math.max(0.0005, v((r) => r.rx));
    const zf = v((r) => r.zf);
    const zb = v((r) => r.zb ?? r.zf);
    const cx = v((r) => r.x ?? 0);
    const cz = v((r) => r.z ?? 0);
    const e = 2 / v((r) => r.e ?? 2);
    for (let s = 0; s < cols; s++) {
      const a = a0 + ((a1 - a0) * s) / seg;
      const c = Math.cos(a);
      const n = Math.sin(a);
      const b = o.bump ? o.bump(a, y) : 0;
      pos.push(cx + Math.sign(c) * Math.abs(c) ** e * rx + c * b, y, cz + Math.sign(n) * Math.abs(n) ** e * (n > 0 ? zf : zb) + n * b);
    }
  }
  for (let j = 0; j < rows - 1; j++) for (let s = 0; s < seg; s++) {
    const p = j * cols + s;
    const q = j * cols + ((s + 1) % cols);
    idx.push(p, p + cols, q, q, p + cols, q + cols);
  }
  if (closed && o.cap !== false) {
    for (const j of [0, rows - 1]) {
      let x = 0, y = 0, z = 0;
      for (let s = 0; s < cols; s++) { const k = (j * cols + s) * 3; x += pos[k]; y += pos[k + 1]; z += pos[k + 2]; }
      const c = pos.length / 3;
      pos.push(x / cols, y / cols, z / cols);
      for (let s = 0; s < seg; s++) {
        const p = j * cols + s;
        const q = j * cols + ((s + 1) % cols);
        if (j) idx.push(p, c, q); else idx.push(p, q, c);
      }
    }
  }
  return finish(pos, idx);
}

/** Tapered tube through 3D points: fingers, hair, straps, cables and neon ribs. Radius may be [width, thickness]. */
export function tube(pts: V3[], radii: (number | V2)[], o: { seg?: number; sub?: number; up?: V3; round?: boolean } = {}): THREE.BufferGeometry {
  const seg = o.seg ?? 8;
  const sub = pts.length > 2 && o.round !== false ? Math.max(1, Math.round((o.sub ?? 4) * Math.max(0.5, Q))) : 1;
  const P = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  const R = (i: number, k: 0 | 1) => { const r = radii[Math.max(0, Math.min(radii.length - 1, i))]; return typeof r === 'number' ? r : r[k]; };
  const rows = (pts.length - 1) * sub + 1;
  const c: THREE.Vector3[] = [];
  for (let j = 0; j < rows; j++) {
    const i = Math.min(pts.length - 2, Math.floor(j / sub));
    const t = j / sub - i;
    c.push(new THREE.Vector3(...([0, 1, 2] as const).map((k) => cr(P(i - 1)[k], P(i)[k], P(i + 1)[k], P(i + 2)[k], t))));
  }
  const up = new THREE.Vector3(...(o.up ?? [0, 0, 1]));
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j < rows; j++) {
    T.subVectors(c[Math.min(rows - 1, j + 1)], c[Math.max(0, j - 1)]).normalize();
    N.copy(up).addScaledVector(T, -up.dot(T));
    if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(T, -T.x);
    N.normalize();
    up.copy(N);
    B.crossVectors(T, N);
    const i = Math.min(pts.length - 2, Math.floor(j / sub));
    const t = j / sub - i;
    const w = THREE.MathUtils.lerp(R(i, 0), R(i + 1, 0), t);
    const h = THREE.MathUtils.lerp(R(i, 1), R(i + 1, 1), t);
    for (let s = 0; s < seg; s++) {
      const a = ((s + 0.5) / seg) * Math.PI * 2;
      const x = Math.cos(a) * w;
      const y = Math.sin(a) * h;
      pos.push(c[j].x + B.x * x + N.x * y, c[j].y + B.y * x + N.y * y, c[j].z + B.z * x + N.z * y);
    }
  }
  for (let j = 0; j < rows - 1; j++) for (let s = 0; s < seg; s++) {
    const p = j * seg + s;
    const q = j * seg + ((s + 1) % seg);
    idx.push(p, q, p + seg, q, q + seg, p + seg);
  }
  for (const j of [0, rows - 1]) {
    const k = pos.length / 3;
    pos.push(c[j].x, c[j].y, c[j].z);
    for (let s = 0; s < seg; s++) idx.push(j * seg + s, k, j * seg + ((s + 1) % seg));
  }
  const g = finish(pos, idx);
  return seg <= 4 ? toCreasedNormals(g, 0.6) : g;
}

/** Free-form sheet for cloaks, coat tails and sashes. */
export function sheet(nu: number, nv: number, fn: (u: number, v: number) => V3): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const NU = Math.max(4, Math.round(nu * Q));
  const NV = Math.max(4, Math.round(nv * Q));
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...fn(i / NU, j / NV));
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const p = j * (NU + 1) + i;
    idx.push(p, p + 1, p + NU + 1, p + 1, p + NU + 2, p + NU + 1);
  }
  return finish(pos, idx);
}

/** Tailors cloth: drops every triangle whose centre fails `keep`. */
export function trim(g: THREE.BufferGeometry, keep: (x: number, y: number, z: number) => boolean) {
  const p = g.attributes.position;
  const src = g.index!.array;
  const out: number[] = [];
  for (let i = 0; i < src.length; i += 3) {
    const [a, b, c] = [src[i], src[i + 1], src[i + 2]];
    if (keep((p.getX(a) + p.getX(b) + p.getX(c)) / 3, (p.getY(a) + p.getY(b) + p.getY(c)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3)) out.push(a, b, c);
  }
  g.setIndex(out);
  return g;
}

function finish(pos: number[], idx: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A curved work surface. Plates and ribs drawn on it in 2D wrap round the limb or torso beneath. */
export interface Wrap { x?: number; y: number; z?: number; /** radius */ R: number; /** facing: 0 front, +90 the figure's left */ yaw?: number; kz?: number; /** radius change per metre up */ taper?: number; pitch?: number; roll?: number }
const D = Math.PI / 180;
export function mapper(w: Wrap) {
  const e = new THREE.Euler((w.pitch ?? 0) * D, (w.yaw ?? 0) * D, (w.roll ?? 0) * D, 'YXZ');
  const v = new THREE.Vector3();
  return (x: number, y: number, h: number): V3 => {
    const R = w.R + (w.taper ?? 0) * y;
    const t = x / w.R;
    // Pivot at the surface, so pitch and roll tilt the plate in place.
    v.set(Math.sin(t) * (R + h), y, Math.cos(t) * (R + h) - w.R).applyEuler(e);
    const s = Math.sin((w.yaw ?? 0) * D);
    const c = Math.cos((w.yaw ?? 0) * D);
    return [(w.x ?? 0) + v.x + s * w.R, w.y + v.y, (w.z ?? 0) + (v.z + c * w.R) * (w.kz ?? 1)];
  };
}

/** Bevelled extruded armour plate, bent onto `w`. Points are [across, up] in metres. */
export function plate(pts: V2[], depth: number, w: Wrap, lift = 0, bevel = 0.35): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const b = Math.min(depth * bevel, 0.012);
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - b * 2), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, steps: 1 });
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = new TessellateModifier(Math.max(0.028, w.R * 0.32) / Math.max(0.6, Q), 5).modify(g);
  const map = mapper(w);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...map(p.getX(i), p.getY(i), p.getZ(i) + b + lift));
  return toCreasedNormals(mergeVertices(g, 1e-5), 0.55);
}

/** Neon rib drawn along a 2D path on `w`. */
export function rib(pts: V2[], width: number, w: Wrap, h = 0.004, close = false): THREE.BufferGeometry {
  const map = mapper(w);
  const src = close ? [...pts, pts[0]] : pts;
  const list: V3[] = [];
  src.forEach((p, i) => {
    if (i === 0) { list.push(map(p[0], p[1], h)); return; }
    const q = src[i - 1];
    const n = Math.max(1, Math.ceil(Math.abs(p[0] - q[0]) / (w.R * 0.35)));
    for (let k = 1; k <= n; k++) list.push(map(q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n, h));
  });
  const out = map(0, 0, 1);
  const o = map(0, 0, 0);
  return tube(list, [[width, 0.0035]], { seg: 4, round: false, up: [out[0] - o[0], out[1] - o[1], out[2] - o[2]] });
}

export const at = (g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * D, r[1] * D, r[2] * D));
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(...s)));
};
export const ball = (r: number, d = 14) => new THREE.SphereGeometry(r, Math.max(8, Math.round(d * 1.4 * Q)), Math.max(6, Math.round(d * Q)));
export const cylinder = (r0: number, r1: number, h: number, seg = 20) => toCreasedNormals(new THREE.CylinderGeometry(r0, r1, h, Math.max(6, Math.round(seg * Math.max(0.7, Q)))), 0.6);
export const torus = (R: number, r: number, seg = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, 6, Math.max(12, Math.round(seg * Q)), arc);

/** Repeatable noise for hair and cloth. */
export const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const swap = (b: Bone): Bone => (/L2?$/.test(b) ? (b.replace(/L(2?)$/, 'R$1') as Bone) : b);

/** Collects parts, then merges them into one skinned geometry. */
export class Sculpt {
  private parts: THREE.BufferGeometry[] = [];

  add(src: THREE.BufferGeometry, surf: Surf, skin: Skin, o: { mirror?: boolean; paint?: (x: number, y: number, z: number) => Surf | null } = {}) {
    this.parts.push(this.dress(src, surf, skin, false, o.paint));
    if (o.mirror) this.parts.push(this.dress(src, surf, skin, true, o.paint));
    return this;
  }
  /** Adds the part on both sides of the body. */
  pair(src: THREE.BufferGeometry, surf: Surf, skin: Skin, paint?: (x: number, y: number, z: number) => Surf | null) {
    return this.add(src, surf, skin, { mirror: true, paint });
  }
  /** Adds the part on the figure's right only (author it on the left). */
  right(src: THREE.BufferGeometry, surf: Surf, skin: Skin) { this.parts.push(this.dress(src, surf, skin, true)); return this; }

  private dress(src: THREE.BufferGeometry, surf: Surf, skin: Skin, mirror: boolean, paint?: (x: number, y: number, z: number) => Surf | null) {
    const p = src.attributes.position;
    const n = p.count;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const su = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    const N = src.attributes.normal;
    const c = new THREE.Color();
    const k = mirror ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      pos.set([x * k, y, z], i * 3);
      nor.set([N.getX(i) * k, N.getY(i), N.getZ(i)], i * 3);
      const m = paint?.(x, y, z) ?? surf;
      c.set(m.c);
      col.set([c.r, c.g, c.b], i * 3);
      su.set([m.glow ?? 0, m.r ?? 0.45, m.m ?? 0.7], i * 3);
      if (typeof skin === 'string') { si[i * 4] = INDEX[mirror ? swap(skin) : skin]; sw[i * 4] = 1; } else {
        const [a, w, b] = skin(x, y, z);
        si[i * 4] = INDEX[mirror ? swap(a) : a]; si[i * 4 + 1] = INDEX[mirror ? swap(b) : b];
        sw[i * 4] = w; sw[i * 4 + 1] = 1 - w;
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSurf', new THREE.BufferAttribute(su, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const id = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i);
    if (mirror) for (let i = 0; i < id.length; i += 3) { const t = id[i]; id[i] = id[i + 1]; id[i + 1] = t; }
    g.setIndex(id);
    return g;
  }

  bake(f: Frame, height: number, pearl = false): FigureAsset {
    const geometry = mergeGeometries(this.parts);
    this.parts.length = 0;
    return { geometry, frame: f, pearl, height };
  }
}
