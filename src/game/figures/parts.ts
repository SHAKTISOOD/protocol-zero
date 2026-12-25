/** Anatomy and wardrobe pieces shared by several figures. Everything is authored on the figure's left (+X). */
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  at, ball, loft, MAT, mapper, plate, rib, rng, sheet, skins, tube,
  type Frame, type LoftOpts, type Ring, type Sculpt, type Skin, type Surf, type V2, type V3, type Wrap,
} from './sculpt';

const G = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));
const DEG = Math.PI / 180;
const near = (a: number, deg: number) => { const d = a / DEG - deg; return ((d + 540) % 360) - 180; };

/* ---------- plate outlines, [across, up] ---------- */
/** Six-sided plate: width at top, middle and bottom. */
export const hex = (top: number, mid: number, bot: number, h: number, my = 0): V2[] =>
  [[-top / 2, h / 2], [top / 2, h / 2], [mid / 2, my], [bot / 2, -h / 2], [-bot / 2, -h / 2], [-mid / 2, my]];
/** Chamfered rectangle. */
export const cut = (w: number, h: number, c: number): V2[] =>
  [[-w / 2 + c, h / 2], [w / 2, h / 2], [w / 2, -h / 2 + c], [w / 2 - c, -h / 2], [-w / 2, -h / 2], [-w / 2, h / 2 - c]];
export const shield = (w: number, h: number): V2[] => [[-w / 2, h / 2], [w / 2, h / 2], [w * 0.42, -h * 0.1], [0, -h / 2], [-w * 0.42, -h * 0.1]];
export const tri = (w: number, h: number): V2[] => [[-w / 2, h / 2], [w / 2, h / 2], [0, -h / 2]];
export const inset = (p: V2[], k: number): V2[] => p.map(([x, y]) => [x * k, y * k]);

/** The game's emblem: a broken inverted triangle. */
export function emblem(S: Sculpt, w: Wrap, size: number, surf: Surf, skin: Skin, right = false) {
  const s = size / 2;
  for (const g of [
    rib([[s * 0.9, s * 0.8], [-s, s * 0.8], [-s * 0.1, -s * 0.9], [s * 0.22, -s * 0.42]], size * 0.045, w, 0.003),
    rib([[s * 0.62, s * 0.36], [-s * 0.28, s * 0.36], [s * 0.0, -s * 0.14]], size * 0.04, w, 0.003),
  ]) if (right) S.right(g, surf, skin); else S.add(g, surf, skin);
}

/** Folded cloth relief: horizontal bunching near `ys`, plus long diagonal creases. */
export const folds = (amp: number, ys: number[], seed = 0) => (a: number, y: number) => {
  // Creases run diagonally and fade in and out round the limb, so they never read as stacked rings.
  let v = 0;
  for (const q of ys) {
    const d = y - q;
    v += G(d, 0.06) * (Math.sin(d * 88 + 2.6 * Math.sin(a + seed) + 1.2 * Math.sin(a * 2 + seed * 1.7)) * (0.5 + 0.5 * Math.sin(a + seed * 3 + q * 20))
      + 0.6 * Math.sin(d * 131 - 3.1 * Math.sin(a - seed) + 2) * (0.5 - 0.5 * Math.sin(a * 2 + seed + q * 9)));
  }
  return amp * (v * 0.75 + Math.sin(a * 2 + y * 17 + seed) * 0.42 + Math.sin(a * 3 - y * 26 + seed * 2) * 0.26);
};

/* ---------- limbs ---------- */

const ARM: [number, number, number][] = [ // height fraction, radius, forward offset
  [1.05, 0.01, 0], [1.03, 0.036, 0], [0.965, 0.058, 0], [0.86, 0.0625, 0.002], [0.66, 0.053, 0.004], [0.5, 0.046, 0], [0.42, 0.042, -0.002],
  [0.34, 0.046, 0.002], [0.24, 0.044, 0.003], [0.12, 0.034, 0], [0, 0.028, 0],
];
/** Arm from shoulder (t=1.1) to wrist (t=0). `k` thickens it. */
export function arm(f: Frame, k: number, from = 1.1, to = 0, o: LoftOpts & { flat?: number } = {}) {
  const L = f.shY - f.wrY;
  const rows = ARM.filter(([t]) => t <= from + 1e-6 && t >= to - 1e-6);
  const xAt = (y: number) => (y > f.elY ? THREE.MathUtils.mapLinear(y, f.shY, f.elY, f.shX + 0.004, f.elX) : THREE.MathUtils.mapLinear(y, f.elY, f.wrY, f.elX, f.wrX));
  return loft(rows.map(([t, r, z]): Ring => ({ y: f.wrY + t * L, rx: r * k * (o.flat ?? 0.94), zf: r * k, zb: r * k, x: xAt(f.wrY + t * L) - (t > 1.04 ? 0.05 : t > 1.02 ? 0.032 : t > 0.95 ? 0.008 : 0), z })), { seg: 24, sub: 4, ...o });
}

export interface LegShape { hip?: number; thigh?: number; knee?: number; calf?: number; ankle?: number; hem?: number }
/** Trouser leg from hip to `hem`. Scales are relative to an athletic adult leg. */
export function leg(f: Frame, s: LegShape = {}, o: LoftOpts = {}) {
  const { hip = 1, thigh = 1, knee = 1, calf = 1, ankle = 1, hem = 0.17 } = s;
  const x = (y: number) => (y > f.kneeY ? THREE.MathUtils.mapLinear(y, f.hipY, f.kneeY, f.hipX, f.kneeX) : THREE.MathUtils.mapLinear(y, f.kneeY, f.ankleY, f.kneeX, f.ankleX));
  const u = (t: number) => f.kneeY + (f.hipY - f.kneeY) * t;
  const d = (t: number) => f.kneeY - (f.kneeY - f.ankleY) * t;
  const rows: Ring[] = [
    { y: u(1.1), rx: 0.09 * hip, zf: 0.09 * hip, zb: 0.1 * hip }, { y: u(0.95), rx: 0.096 * hip, zf: 0.1 * hip, zb: 0.112 * hip },
    { y: u(0.75), rx: 0.092 * thigh, zf: 0.102 * thigh, zb: 0.098 * thigh }, { y: u(0.45), rx: 0.08 * thigh, zf: 0.092 * thigh, zb: 0.084 * thigh },
    { y: u(0.18), rx: 0.066 * knee, zf: 0.076 * knee, zb: 0.066 * knee }, { y: u(0), rx: 0.063 * knee, zf: 0.072 * knee, zb: 0.062 * knee },
    { y: d(0.2), rx: 0.062 * calf, zf: 0.058 * calf, zb: 0.072 * calf }, { y: d(0.42), rx: 0.061 * calf, zf: 0.052 * calf, zb: 0.076 * calf },
    { y: d(0.68), rx: 0.05 * calf, zf: 0.047 * calf, zb: 0.058 * calf }, { y: d(0.88), rx: 0.042 * ankle, zf: 0.044 * ankle, zb: 0.046 * ankle },
  ].map((r) => ({ ...r, x: x(r.y), z: r.y < f.kneeY ? -0.012 * Math.min(1, (f.kneeY - r.y) / 0.2) : 0 }));
  const keep = rows.filter((r) => r.y > hem);
  const last = rows.find((r) => r.y <= hem) ?? rows[rows.length - 1];
  keep.push({ ...last, y: hem, x: x(hem) });
  return loft(keep, { seg: 28, sub: 5, ...o });
}

/** Relaxed or clenched hand. */
export function hand(S: Sculpt, f: Frame, surf: Surf, k = 1, curl = 0.45, tips: Surf = surf, knuckle?: Surf) {
  const X = f.wrX + 0.002;
  const Y = f.wrY;
  const sk: Skin = 'handL';
  S.pair(loft([
    { y: Y + 0.02, rx: 0.024 * k, zf: 0.029 * k, x: X }, { y: Y - 0.02 * k, rx: 0.022 * k, zf: 0.036 * k, x: X },
    { y: Y - 0.055 * k, rx: 0.02 * k, zf: 0.044 * k, x: X, e: 2.5 }, { y: Y - 0.092 * k, rx: 0.018 * k, zf: 0.043 * k, x: X, e: 2.6 }, { y: Y - 0.1 * k, rx: 0.012 * k, zf: 0.036 * k, x: X },
  ], { seg: 18, sub: 3 }), surf, sk);
  for (let i = 0; i < 4; i++) {
    const z = (0.033 - i * 0.022) * k;
    const l = [0.92, 1.02, 0.97, 0.8][i] * k;
    const a = curl * (1 + i * 0.12);
    let x = X, y = Y - 0.09 * k, t = 0.12 + a * 0.5;
    const pts: V3[] = [[x, y + 0.012, z]];
    for (const [len, bend] of [[0.04, 0.9], [0.028, 1.1], [0.022, 0.8]] as const) {
      x -= Math.sin(t) * len * l; y -= Math.cos(t) * len * l; t += a * bend;
      pts.push([x, y, z * 0.94]);
    }
    S.pair(tube(pts.slice(0, 3), [0.0108 * k, 0.0102 * k, 0.0094 * k], { seg: 8, sub: 3 }), surf, sk);
    S.pair(tube(pts.slice(1), [0.0101 * k, 0.0093 * k, 0.0068 * k], { seg: 8, sub: 3 }), tips, sk);
    if (knuckle) S.pair(at(ball(0.0115 * k, 8), [X + 0.013 * k, Y - 0.088 * k, z], [0, 0, 0], [0.7, 1.1, 1]), knuckle, sk);
  }
  S.pair(tube([[X - 0.002, Y - 0.03 * k, 0.026 * k], [X - 0.008 * k, Y - 0.058 * k, 0.052 * k], [X - 0.016 * k, Y - 0.088 * k, 0.058 * k], [X - 0.024 * k, Y - 0.108 * k, 0.05 * k]], [0.0135 * k, 0.0125 * k, 0.0108 * k, 0.0075 * k], { seg: 8, sub: 3 }), surf, sk);
}

/* ---------- head ---------- */

export const HEAD_Y = 1.718;
export interface HeadOpts { y?: number; skin?: Surf; lips?: string; brow?: Surf; iris?: string; soft?: number; k?: number }
/** Sculpted human head about 23.5 cm tall. `soft` 0..1 blends from an angular to a finer face. */
export function head(S: Sculpt, f: Frame, o: HeadOpts = {}) {
  const Y = o.y ?? HEAD_Y;
  const soft = o.soft ?? 0;
  const k = o.k ?? 1;
  const skin = o.skin ?? MAT.skin;
  const jaw = 1 - soft * 0.13;
  const rows: [number, number, number, number][] = [
    [-0.121, 0.014 * jaw, 0.072, -0.03], [-0.114, 0.03 * jaw, 0.083, 0], [-0.098, 0.046 * jaw, 0.089, 0.03], [-0.074, 0.058 * jaw, 0.089, 0.058],
    [-0.044, 0.0655 - soft * 0.003, 0.0885, 0.076], [-0.008, 0.0705, 0.088, 0.09], [0.028, 0.073, 0.089, 0.098], [0.062, 0.071, 0.087, 0.099],
    [0.09, 0.06, 0.074, 0.088], [0.109, 0.041, 0.05, 0.064], [0.119, 0.012, 0.016, 0.02],
  ];
  const sculpt = (a: number, yy: number) => {
    const y = (yy - Y) / k;
    const n = near(a, 90);
    const m = Math.abs(n);
    let v = 0;
    const ny = y > -0.026 ? THREE.MathUtils.clamp((0.03 - y) / 0.056, 0, 1) : THREE.MathUtils.clamp(1 - (-0.026 - y) / 0.011, 0, 1);
    v += (0.0215 - soft * 0.0065) * ny * G(n, 6.2 - soft * 1.8 + ny * 1.5);
    v -= 0.0105 * G(m - 23, 9.5) * G(y - 0.011, 0.0115);
    v += (0.0052 - soft * 0.0028) * G(m - 19, 14) * G(y - 0.0345, 0.0075);
    v += 0.0048 * G(m - 40, 13) * G(y + 0.018, 0.015);
    v -= 0.0045 * G(m - 40, 12) * G(y + 0.058, 0.018);
    v += (0.0048 - soft * 0.0004) * G(n, 12 - soft * 2) * (G(y + 0.0575, 0.0042) + 1.08 * G(y + 0.0685, 0.005));
    v -= 0.0022 * G(n, 14) * G(y + 0.063, 0.0017);
    v += 0.0065 * G(n, 13) * G(y + 0.099, 0.0115);
    return v * k;
  };
  const lips = o.lips;
  S.add(loft(rows.map(([y, rx, zf, zb]) => ({ y: Y + y * k, rx: rx * k, zf: zf * k, zb: zb * k, z: 0.008, e: 2.08 })), { seg: 72, sub: 7, bump: sculpt }), skin, 'head', {
    paint: (x, y) => {
      const r = (y - Y) / k;
      if (lips && Math.abs(x) < 0.024 * k && Math.abs(r + 0.063) < 0.014) {
        // Soft-edged tint, so the lip line does not follow the vertex grid.
        const t = 1 - THREE.MathUtils.smoothstep(Math.hypot(x / (0.0205 * k), (r + 0.063) / 0.0092), 0.62, 1.12);
        if (t > 0) return { c: `#${new THREE.Color(skin.c).lerp(new THREE.Color(lips), t).getHexString()}`, r: 0.46 - 0.16 * t, m: 0.03 };
      }
      if (soft) {
        const t = 1 - THREE.MathUtils.smoothstep(Math.hypot((Math.abs(x) - 0.033) / 0.023, (r - 0.0135) / 0.012), 0.55, 1.15);
        if (t > 0) return { c: `#${new THREE.Color(skin.c).lerp(new THREE.Color('#4a2532'), t * 0.85).getHexString()}`, r: 0.48, m: 0.03 };
      }
      return null;
    },
  });
  for (const p of [[-0.006, 0.1]] as const) S.pair(at(ball(0.02, 10), [0.0735 * k, Y + p[0], -0.004], [0, -18, 6], [0.32, 1.45, 0.9]), skin, 'head');
  // Eyes: recessed globes under a dark upper lid.
  const E = (x: number, y: number, z: number): V3 => [x * k, Y + y * k, 0.008 + z * k];
  S.pair(at(ball(0.0118 * k, 14), E(0.0312, 0.0105, 0.0655), [0, 14, 0], [1.28, 0.62, 1]), { c: '#7f8794', r: 0.22, m: 0.05 }, 'head');
  S.pair(at(ball(0.0062 * k, 12), E(0.0305, 0.0112, 0.0745), [0, 10, 0], [1, 1.02, 0.55]), { c: o.iris ?? '#1a120e', r: 0.12, m: 0.1 }, 'head');
  const lash = 0.0021 + soft * 0.0012;
  S.pair(tube([E(0.0155, 0.0095, 0.0775), E(0.023, 0.0172, 0.0792), E(0.032, 0.0182, 0.0775), E(0.0418, 0.0142, 0.0706), E(0.0475 + soft * 0.003, 0.0118 + soft * 0.004, 0.0655)], [0.0012, lash, lash, lash, 0.0007], { seg: 6, sub: 4 }), { c: '#07060a', r: 0.5, m: 0.2 }, 'head');
  S.pair(tube([E(0.018, 0.005, 0.0772), E(0.031, 0.0022, 0.0765), E(0.044, 0.007, 0.0695)], [0.0007, 0.001, 0.0006], { seg: 5, sub: 4 }), { c: '#2a1414', r: 0.6, m: 0.1 }, 'head');
  S.pair(tube([E(0.0125, 0.0225 + soft * 0.004, 0.0872), E(0.024, 0.0285 + soft * 0.007, 0.0862), E(0.038, 0.0355 + soft * 0.004, 0.0785), E(0.051, 0.0305 + soft * 0.003, 0.0665)], [[0.0016, 0.0034 - soft * 0.0014], [0.002, 0.005 - soft * 0.0026], [0.002, 0.004 - soft * 0.002], [0.0008, 0.0012]], { seg: 6, sub: 4 }), o.brow ?? MAT.hair, 'head');
  neck(S, f, skin, Y);
}
export function neck(S: Sculpt, f: Frame, surf: Surf, Y = HEAD_Y, k = 1) {
  S.add(loft([
    { y: Y - 0.07, rx: 0.05 * k, zf: 0.046 * k, zb: 0.058 * k, z: -0.012 }, { y: f.neckY + 0.02, rx: 0.052 * k, zf: 0.05 * k, zb: 0.056 * k, z: -0.012 },
    { y: f.neckY - 0.03, rx: 0.06 * k, zf: 0.054 * k, zb: 0.062 * k, z: -0.014 }, { y: f.neckY - 0.07, rx: 0.1 * k, zf: 0.062 * k, zb: 0.07 * k, z: -0.012 },
  ], { seg: 24, sub: 4 }), surf, skins(f).torso);
}

/** One flattened, curving lock of hair rooted on the scalp. Azimuth 0 = front, 90 = the figure's left. */
export function lock(Y: number, az: number, el: number, len: number, dir: V3, w: number, droop = 0.3): THREE.BufferGeometry {
  const a = az * DEG;
  const e = el * DEG;
  const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  const p = [n[0] * 0.071, Y + 0.014 + n[1] * 0.099, n[2] * 0.091 - 0.002];
  const q = (i: number, s: number, t: number, d: number) => p[i] + (n[i] * s + dir[i] * t - (i === 1 ? d : 0)) * len;
  const P = (s: number, t: number, d: number): V3 => [q(0, s, t, d), q(1, s, t, d), q(2, s, t, d)];
  return tube([P(-0.16, -0.05, 0), P(0.13, 0.16, 0), P(0.24, 0.48, droop * 0.25), P(0.27, 0.8, droop * 0.7), P(0.24, 1.04, droop * 1.2)],
    [[w * 1.25, w * 0.5], [w * 1.35, w * 0.46], [w * 0.98, w * 0.32], [w * 0.5, w * 0.17], [0.0004, 0.0003]], { seg: 4, sub: 3, up: [n[0], n[1], n[2]] });
}
export function scalp(S: Sculpt, Y: number, surf: Surf, k = 1, front = 0.05) {
  // Hairline: high at the front, down to the nape behind.
  S.add(loft([[0.128, 0.012, 0.014, 0.02], [0.117, 0.046, 0.053, 0.068], [0.097, 0.066, 0.078, 0.095], [0.066, 0.0775, 0.08 + (front > 0.05 ? 0.0125 : 0), 0.107], [0.03, 0.0795, 0.02, 0.107], [-0.01, 0.0755, -0.012, 0.1], [-0.05, 0.062, -0.03, 0.084], [-0.075, 0.046, -0.036, 0.066]].map(([y, rx, zf, zb], i) => ({ y: Y + y, rx: rx * k, zf: zf * (i < 3 ? k : 1), zb: zb * k, z: 0.004 })), { seg: 40, sub: 4, cap: true }), surf, 'head');
}

/* ---------- hood, coat, footwear ---------- */

/** Deep pointed cowl with a shadowed opening. */
export function hood(S: Sculpt, Y: number, surf: Surf, lining: Surf, trim?: Surf, k = 1) {
  const make = (d: number) => sheet(44, 34, (u, v) => {
    // u wraps from one edge of the opening round the back to the other; v runs crown to shoulders.
    const s = u * 2 - 1;
    const t = v;
    const open = THREE.MathUtils.lerp(0.08, 0.54, Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62)) * (t > 0.86 ? THREE.MathUtils.mapLinear(t, 0.86, 1, 1, 0.55) : 1);
    const a = (Math.PI - open) * s; // 0 at the back
    const wide = 0.016 + 0.1 * Math.sin(Math.min(1, t * 1.5) * Math.PI / 2) + 0.05 * THREE.MathUtils.smoothstep(t, 0.72, 1);
    const deep = 0.03 + 0.118 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) + 0.02 * THREE.MathUtils.smoothstep(t, 0.75, 1);
    const front = THREE.MathUtils.smoothstep(Math.abs(s), 0.55, 1);
    const peak = (1 - t) ** 2.2;
    const y = 0.146 - 0.34 * t + front * (0.022 * peak - 0.018 * Math.sin(t * Math.PI));
    const x = Math.sin(a) * wide * (1 - 0.1 * front);
    const z = -Math.cos(a) * deep - 0.012 + front * (0.028 + 0.052 * peak) - 0.03 * peak * (1 - front);
    const crease = 0.0045 * Math.sin(t * 26 + Math.abs(s) * 7) * (1 - front) * THREE.MathUtils.smoothstep(t, 0.2, 0.6);
    const r = 1 - d / 0.13 + crease / 0.12;
    return [x * k * r, Y + y * k * (1 - d * 0.6), (z * r + (d ? -0.004 : 0)) * k + 0.004];
  });
  S.add(make(0), surf, 'head');
  S.add(make(0.007), lining, 'head');
  if (trim) for (const s of [0, 1]) {
    const g = make(0);
    const p = g.attributes.position;
    const nu = Math.round(Math.sqrt((p.count * 44) / 34)) ; // columns
    let cols = nu;
    for (let c = nu - 3; c <= nu + 3; c++) if (p.count % c === 0 && Math.abs(p.count / c - (p.count / nu)) < 6) cols = c;
    const rows = p.count / cols;
    const pts: V3[] = [];
    for (let j = 1; j < rows; j += 2) { const i = j * cols + (s ? cols - 1 : 0); pts.push([p.getX(i), p.getY(i), p.getZ(i) + 0.002]); }
    S.add(tube(pts, [0.0035], { seg: 6, sub: 1 }), trim, 'head');
  }
}

export interface CoatOpts { top?: number; hem?: number; from?: number; flare?: number; tatter?: number; seed?: number; waist?: V2; edge?: Surf; lining?: Surf }
/** Split coat tails. Each half sweeps from the front of one hip round to the spine. */
export function coat(S: Sculpt, f: Frame, surf: Surf, o: CoatOpts = {}) {
  const { top = 1.09, hem = 0.17, from = 38, flare = 0.4, tatter = 0.02, seed = 3, waist = [0.17, 0.125] } = o;
  const r = rng(seed * 7919 + 11);
  const jag = Array.from({ length: 24 }, () => r());
  const at2 = (u: number, v: number, d = 0): V3 => {
    const a = THREE.MathUtils.lerp(from, -97, u) * DEG;
    const j = u * 13;
    const n = Math.floor(j);
    const tear = tatter * THREE.MathUtils.lerp(jag[n], jag[n + 1], j - n) + tatter * 0.5 * Math.abs(((j * 1.7) % 1) - 0.5);
    const len = (top - hem) * (0.8 + 0.2 * Math.sin(Math.min(1, u * 1.25) * Math.PI / 2)) - tear * 2;
    const y = top - v * len;
    const spread = flare * v ** 1.35;
    const fold = Math.sin(u * 21 + v * 1.8 + seed) * 0.026 * v + Math.sin(u * 9 + seed) * 0.03 * v;
    const rx = waist[0] + spread * 0.42 + fold - d;
    const rz = waist[1] + spread * (0.22 + 0.62 * u) + fold - d;
    return [Math.cos(a) * rx, y, Math.sin(a) * rz];
  };
  const sk = skins(f).tail;
  S.pair(sheet(46, 26, (u, v) => at2(u, v)), surf, sk);
  if (o.lining) S.pair(sheet(30, 18, (u, v) => at2(u, v, 0.006)), o.lining, sk);
  if (o.edge) S.pair(tube(Array.from({ length: 12 }, (_, i) => at2(0, i / 11)), [0.0038], { seg: 6, sub: 2 }), o.edge, sk);
}

/** Layered fabric wound round the neck and shoulders. */
export function scarf(S: Sculpt, f: Frame, surf: Surf, wide = 0.2, y = 1.5) {
  const fold = (seed: number) => (a: number, yy: number) => 0.008 * Math.sin(yy * 95 + Math.sin(a * 1.5 + seed) * 3) + 0.005 * Math.sin(a * 6 + yy * 40 + seed);
  S.add(loft([{ y: y + 0.12, rx: 0.088, zf: 0.1, zb: 0.085, z: 0.012 }, { y: y + 0.085, rx: 0.115, zf: 0.13, zb: 0.108, z: 0.012 }, { y: y + 0.045, rx: 0.135, zf: 0.142, zb: 0.12, z: 0.006 }, { y: y + 0.0, rx: wide * 0.86, zf: 0.146, zb: 0.13 }, { y: y - 0.05, rx: wide, zf: 0.142, zb: 0.14 }, { y: y - 0.1, rx: wide * 1.04, zf: 0.147, zb: 0.148 }], { seg: 44, sub: 6, cap: false, bump: fold(1) }), surf, skins(f).torso);
  S.add(loft([{ y: y + 0.1, rx: 0.1, zf: 0.118, zb: 0.095, z: 0.016 }, { y: y + 0.055, rx: 0.13, zf: 0.158, zb: 0.12, z: 0.016 }, { y: y + 0.015, rx: 0.122, zf: 0.152, zb: 0.115, z: 0.012 }], { seg: 44, sub: 5, bump: fold(4) }), surf, 'chest');
}

export interface ShoeOpts { upper: Surf; sole: Surf; glow: Surf; trim: Surf; k?: number; high?: number; chunky?: number; strap?: Surf }
/** High-top sneaker with a sculpted midsole and light strip. */
export function sneaker(S: Sculpt, f: Frame, o: ShoeOpts) {
  const k = o.k ?? 1;
  const c = o.chunky ?? 1;
  const X = f.ankleX;
  const sk: Skin = 'footL';
  const outline = (e: number): V2[] => [[-0.032, -0.088], [0.03, -0.088], [0.041, -0.05], [0.043, 0.03], [0.054, 0.1], [0.05, 0.16], [0.026, 0.198], [-0.012, 0.2], [-0.036, 0.16], [-0.04, 0.09], [-0.034, 0.01], [-0.039, -0.05]].map(([x, z]) => [(x + Math.sign(x) * e) * k, (z + Math.sign(z) * e) * k] as V2);
  const slab = (e: number, h: number, y: number, bevel: number) => {
    const sh = new THREE.Shape(outline(e).map(([x, z]) => new THREE.Vector2(x, z)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, h - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 4 });
    const p = g.attributes.position;
    // Lay flat, and curl the toe up slightly.
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i), t = p.getZ(i) + bevel; p.setXYZ(i, X + x, y + t + Math.max(0, z - 0.12 * k) ** 2 * 1.6, z); }
    g.computeVertexNormals();
    return toCreasedNormals(g, 0.7);
  };
  S.pair(slab(0.006 * c, 0.018, 0, 0.004), o.sole, sk);
  S.pair(slab(0.009 * c, 0.013, 0.017, 0.003), o.glow, sk);
  S.pair(slab(0.007 * c, 0.02 * c, 0.029, 0.005), o.sole, sk);
  const U = 0.034 + 0.016 * c;
  // Upper: rings along the foot, laid down from vertical.
  const g = loft([
    { y: -0.092 * k, rx: 0.02 * k, zb: 0.05, zf: 0.004 }, { y: -0.078 * k, rx: 0.037 * k, zb: 0.088, zf: 0.006, e: 2.4 }, { y: -0.03 * k, rx: 0.042 * k, zb: 0.1, zf: 0.006, e: 2.5 },
    { y: 0.03 * k, rx: 0.044 * k, zb: 0.088, zf: 0.006, e: 2.5 }, { y: 0.08 * k, rx: 0.048 * k, zb: 0.062, zf: 0.006, e: 2.5 }, { y: 0.135 * k, rx: 0.049 * k, zb: 0.044, zf: 0.006, e: 2.4 },
    { y: 0.175 * k, rx: 0.042 * k, zb: 0.034, zf: 0.005, e: 2.3 }, { y: 0.2 * k, rx: 0.02 * k, zb: 0.016, zf: 0.003 },
  ], { seg: 28, sub: 4 });
  S.pair(at(g, [X, U, 0], [90, 0, 0]), o.upper, sk);
  const high = o.high ?? 0.2;
  S.pair(loft([{ y: 0.07, rx: 0.044, zf: 0.052, zb: 0.056 }, { y: 0.12, rx: 0.045, zf: 0.05, zb: 0.052 }, { y: high - 0.02, rx: 0.049, zf: 0.055, zb: 0.054 }, { y: high, rx: 0.052, zf: 0.059, zb: 0.055 }, { y: high + 0.006, rx: 0.045, zf: 0.05, zb: 0.048 }].map((r) => ({ ...r, rx: r.rx * k, zf: r.zf * k, zb: r.zb * k, x: X, z: -0.012 })), { seg: 26, sub: 3 }), o.upper, sk);
  // Tongue, lace bars and side panels.
  S.pair(tube([[X, U + 0.03, 0.135 * k], [X, U + 0.066, 0.085 * k], [X, high - 0.03, 0.05 * k], [X, high + 0.035, 0.062 * k]], [[0.022, 0.006], [0.025, 0.008], [0.026, 0.008], [0.027, 0.006]], { seg: 8, up: [0, 0.6, 1] }), o.sole, sk);
  for (let i = 0; i < 4; i++) S.pair(tube([[X - 0.032 * k, U + 0.036 + i * 0.017, (0.113 - i * 0.02) * k], [X, U + 0.05 + i * 0.017, (0.121 - i * 0.02) * k], [X + 0.032 * k, U + 0.036 + i * 0.017, (0.113 - i * 0.02) * k]], [[0.005, 0.003]], { seg: 6, sub: 3, up: [0, 1, 0.6] }), i === 1 ? o.trim : o.sole, sk);
  const side: Wrap = { x: X, y: 0.085, z: 0.02, R: 0.05 * k, yaw: 90 };
  S.pair(plate([[-0.075, -0.03], [-0.02, 0.012], [0.03, 0.03], [0.075, 0.03], [0.09, -0.026]], 0.009, { ...side, R: 0.09, x: X - 0.04 }, -0.0035), o.sole, sk);
  S.pair(rib([[-0.066, -0.024], [-0.018, 0.012], [0.03, 0.028]], 0.0035, { ...side, R: 0.09, x: X - 0.04 }, 0.0065), o.trim, sk);
  S.pair(plate(cut(0.06, 0.07, 0.014), 0.012, { x: X, y: 0.115, z: -0.012, R: 0.052 * k, yaw: 180 }, 0), o.sole, sk);
  S.pair(rib([[0, -0.022], [0, 0.026]], 0.006, { x: X, y: 0.115, z: -0.012, R: 0.052 * k, yaw: 180 }, 0.013), o.glow, sk);
  if (o.strap) S.pair(loft([{ y: high - 0.035, rx: 0.051 * k, zf: 0.058 * k, x: X, z: -0.012 }, { y: high - 0.012, rx: 0.053 * k, zf: 0.06 * k, x: X, z: -0.012 }], { seg: 24, sub: 1 }), o.strap, sk);
}

/** Belt with buckle. */
export function belt(S: Sculpt, y: number, rx: number, zf: number, zb: number, surf: Surf, buckle: Surf, h = 0.042) {
  S.add(loft([{ y: y - h / 2, rx: rx - 0.004, zf: zf - 0.004, zb: zb - 0.004 }, { y: y - h / 2 + 0.004, rx, zf, zb }, { y: y + h / 2 - 0.004, rx, zf, zb }, { y: y + h / 2, rx: rx - 0.004, zf: zf - 0.004, zb: zb - 0.004 }], { seg: 40, sub: 1 }), surf, 'pelvis');
  const w: Wrap = { y, R: rx, kz: zf / rx };
  const b = h * 0.68;
  S.add(rib([[-b, -b * 0.8], [-b, b * 0.8], [b, b * 0.8], [b, -b * 0.8]], 0.0048, w, 0.007, true), buckle, 'pelvis');
  S.add(plate(cut(b * 1.1, b, 0.005), 0.008, w), buckle, 'pelvis');
  S.add(rib([[-b * 0.2, 0], [b * 0.95, 0]], 0.0028, w, 0.011), buckle, 'pelvis');
}

/** Curved, faceted armour dome with a turned-in lip. Axis +Y, apex up. */
export function dome(rx: number, ry: number, rz: number, span = 1.5, e = 2.4, seg = 14, rows = 6, lip = 0.014): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const pw = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / e);
  for (let j = 0; j <= rows + 1; j++) {
    const t = (Math.min(j, rows) / rows) * span;
    const s = j > rows ? 1 - lip / Math.min(rx, rz) : 1;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(pw(Math.sin(t)) * pw(Math.cos(a)) * rx * s, pw(Math.cos(t)) * ry - (j > rows ? lip * 0.2 : 0), pw(Math.sin(t)) * pw(Math.sin(a)) * rz * s);
    }
  }
  for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) {
    const p = j * seg + i;
    const q = j * seg + ((i + 1) % seg);
    idx.push(p, q, p + seg, q, q + seg, p + seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return toCreasedNormals(g, 0.5);
}

export { mapper, rib };
