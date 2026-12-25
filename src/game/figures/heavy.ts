/** Heavy armour: Vex and the enemy machines, plus the hooded Elite Hunter and the Security Drone. */
import * as THREE from 'three';
import { arm, belt, coat, cut, dome, folds, hand, HEAD_Y, hex, hood, inset, leg, neck, scarf, shield, sneaker } from './parts';
import {
  at, ball, cylinder, frame, loft, MAT, neon, plate, rib, Sculpt, setDetail, skins, torus, tube,
  type FigureAsset, type Frame, type Skin, type Surf, type V2, type Wrap,
} from './sculpt';

const RED = '#ff1a1a';
interface Kit { f: Frame; under: Surf; plate: Surf; edge: Surf; trim: Surf; hot: Surf; arm: number; fore: number; leg: number }

const lx = (f: Frame, y: number) => (y > f.kneeY ? THREE.MathUtils.mapLinear(y, f.hipY, f.kneeY, f.hipX, f.kneeX) : THREE.MathUtils.mapLinear(y, f.kneeY, f.ankleY, f.kneeX, f.ankleX));
const ax = (f: Frame, y: number) => (y > f.elY ? THREE.MathUtils.mapLinear(y, f.shY, f.elY, f.shX, f.elX) : THREE.MathUtils.mapLinear(y, f.elY, f.wrY, f.elX, f.wrX));

/** Armoured limbs shared by the three heavies: under-suit, segmented plates, lit seams, gauntlets and sabatons. */
function limbs(S: Sculpt, K: Kit) {
  const { f, under, plate: P, edge: E, trim: T, hot: H } = K;
  const sk = skins(f);
  const A = K.arm;
  const F = K.fore;
  const L = K.leg;
  S.pair(arm(f, 1.12 * A, 1.1, 0, { sub: 5 }), under, sk.arm);
  // Upper arm: three stacked lames.
  for (let i = 0; i < 3; i++) {
    const y = f.shY - 0.115 - i * 0.05;
    S.pair(plate([[-0.062 * A, 0.028], [0.062 * A, 0.028], [0.07 * A, -0.012], [0.03 * A, -0.032], [-0.03 * A, -0.032], [-0.07 * A, -0.012]], 0.014, { x: ax(f, y), y, R: 0.066 * A, yaw: 84 }), i === 1 ? E : P, 'armL');
  }
  S.pair(at(cylinder(0.05 * A, 0.05 * A, 0.115 * A, 16), [f.elX, f.elY, 0], [0, 0, 90]), E, 'foreL');
  S.pair(plate(shield(0.075 * A, 0.1 * A), 0.02, { x: f.elX, y: f.elY + 0.004, R: 0.06 * A, yaw: 165 }), P, 'foreL');
  // Gauntlet: squared shell, outer guard and lit window.
  const fy = (t: number) => f.wrY + (f.elY - f.wrY) * t;
  S.pair(loft([[0.84, 0.05], [0.8, 0.062], [0.6, 0.067], [0.3, 0.06], [0.06, 0.05], [0.02, 0.042]].map(([t, r]) => ({ y: fy(t), rx: r * F, zf: r * F * 1.04, x: ax(f, fy(t)), e: 3.2 })), { seg: 28, sub: 3 }), P, 'foreL');
  const g: Wrap = { x: ax(f, fy(0.45)), y: fy(0.45), R: 0.072 * F, yaw: 88, taper: 0.03 };
  const h = (f.elY - f.wrY) * 0.8;
  S.pair(plate(hex(0.08 * F, 0.104 * F, 0.068 * F, h, h * 0.16), 0.02, g, -0.004), P, 'foreL');
  S.pair(plate(hex(0.05 * F, 0.062 * F, 0.04 * F, h * 0.62, h * 0.1), 0.01, g, 0.014), E, 'foreL');
  S.pair(plate(cut(0.03 * F, h * 0.34, 0.008), 0.006, g, 0.0225), H, 'foreL');
  S.pair(rib([[-0.043 * F, h * 0.36], [-0.05 * F, h * 0.12], [-0.034 * F, -h * 0.42]], 0.0045, g, 0.0165), T, 'foreL');
  S.pair(plate(cut(0.07 * F, h * 0.5, 0.012), 0.013, { ...g, yaw: 0, R: 0.066 * F }), E, 'foreL');
  S.pair(rib([[-0.026 * F, -h * 0.31], [0.026 * F, -h * 0.31]], 0.0042, { ...g, yaw: 0, R: 0.064 * F }, 0.006), T, 'foreL');
  hand(S, f, E, 1.14 * F, 0.95, E, P);

  S.pair(leg(f, { hip: 0.98 * L, thigh: 0.98 * L, knee: 1.05 * L, calf: 1.0 * L, ankle: 1.25 * L, hem: 0.1 }, { sub: 4, bump: (_a, y) => 0.002 * Math.sin(y * 150) }), under, sk.leg);
  // Cuisses.
  const ty = f.kneeY + (f.hipY - f.kneeY) * 0.52;
  const th = (f.hipY - f.kneeY) * 0.62;
  const fr: Wrap = { x: lx(f, ty), y: ty, R: 0.098 * L, yaw: 12, taper: 0.13 };
  const front = hex(0.13 * L, 0.15 * L, 0.086 * L, th, th * 0.18);
  S.pair(plate(front, 0.024, fr), P, 'thighL');
  S.pair(plate(inset(hex(0.13 * L, 0.15 * L, 0.086 * L, th, th * 0.18), 0.56), 0.012, fr, 0.02), E, 'thighL');
  S.pair(rib([[0.05 * L, th * 0.42], [0.062 * L, th * 0.16], [0.032 * L, -th * 0.42]], 0.0058, fr, 0.0245), T, 'thighL');
  const sd: Wrap = { ...fr, yaw: 100 };
  S.pair(plate([[-0.05 * L, th * 0.5], [0.05 * L, th * 0.5], [0.062 * L, th * 0.1], [0.036 * L, -th * 0.42], [-0.036 * L, -th * 0.42], [-0.062 * L, th * 0.1]], 0.028, sd), P, 'thighL');
  S.pair(plate(cut(0.05 * L, th * 0.36, 0.01), 0.012, { ...sd, y: ty + th * 0.1 }, 0.024), E, 'thighL');
  S.pair(rib([[-0.012 * L, -th * 0.1], [-0.012 * L, -th * 0.34]], 0.0055, sd, 0.0285), T, 'thighL');
  S.pair(plate(hex(0.1 * L, 0.12 * L, 0.08 * L, th * 0.86, 0), 0.018, { ...fr, yaw: 180 }), P, 'thighL');
  // Knee cop.
  const kn: Wrap = { x: f.kneeX, y: f.kneeY + 0.01, R: 0.084 * L, yaw: 4 };
  const kp: V2[] = [[-0.03 * L, 0.066 * L], [0.03 * L, 0.066 * L], [0.056 * L, 0.02 * L], [0.036 * L, -0.05 * L], [-0.036 * L, -0.05 * L], [-0.056 * L, 0.02 * L]];
  S.pair(plate(kp, 0.032, kn, -0.002), E, 'shinL');
  S.pair(plate(inset(kp, 0.6), 0.014, kn, 0.026), P, 'shinL');
  S.pair(rib([[-0.036 * L, 0.012 * L], [0, -0.014 * L], [0.036 * L, 0.012 * L]], 0.0055, kn, 0.0315), T, 'shinL');
  S.pair(at(cylinder(0.046 * L, 0.046 * L, 0.024, 18), [f.kneeX + 0.062 * L, f.kneeY, 0], [0, 0, 90]), E, 'shinL');
  // Greaves.
  const sy = (t: number) => f.ankleY + (f.kneeY - f.ankleY) * t;
  S.pair(loft([[0.84, 0.066, 0.07], [0.8, 0.078, 0.086], [0.62, 0.084, 0.096], [0.36, 0.075, 0.084], [0.12, 0.07, 0.074], [0.06, 0.06, 0.064]].map(([t, rx, rz]) => ({ y: sy(t), rx: rx * L, zf: rz * L * 0.94, zb: rz * L, x: lx(f, sy(t)), z: -0.01, e: 3 })), { seg: 30, sub: 3 }), P, 'shinL');
  const sg: Wrap = { x: lx(f, sy(0.46)), y: sy(0.46), z: -0.01, R: 0.082 * L, yaw: 3 };
  const sh = (f.kneeY - f.ankleY) * 0.74;
  const sp = hex(0.092 * L, 0.112 * L, 0.066 * L, sh, sh * 0.2);
  S.pair(plate(sp, 0.022, sg, -0.002), P, 'shinL');
  S.pair(plate(inset(sp, 0.52), 0.012, sg, 0.018), E, 'shinL');
  S.pair(rib([[-0.036 * L, sh * 0.4], [-0.046 * L, sh * 0.18], [-0.024 * L, -sh * 0.42]], 0.0058, sg, 0.021), T, 'shinL');
  S.pair(plate(cut(0.066 * L, sh * 0.5, 0.012), 0.02, { ...sg, yaw: 96 }), E, 'shinL');
  S.pair(rib([[-0.012 * L, sh * 0.16], [-0.012 * L, -sh * 0.16]], 0.006, { ...sg, yaw: 96 }, 0.0205), T, 'shinL');
  // Sabaton.
  const X = f.ankleX;
  S.pair(at(loft([[-0.1, 0.03, 0.05], [-0.086, 0.052, 0.09], [-0.02, 0.058, 0.108], [0.05, 0.062, 0.084], [0.12, 0.066, 0.056], [0.175, 0.056, 0.042], [0.195, 0.036, 0.026]].map(([y, rx, zb]) => ({ y: y * L, rx: rx * L * 0.95, zb: zb * Math.sqrt(L), zf: 0.03, e: 3.2 })), { seg: 24, sub: 2 }), [X, 0.03, 0], [90, 0, 0]), P, 'footL');
  S.pair(at(loft([[-0.102, 0.05], [0, 0.062], [0.12, 0.07], [0.2, 0.04]].map(([y, rx]) => ({ y: y * L, rx: rx * L * 0.96, zf: 0.011, e: 4 })), { seg: 18, sub: 2 }), [X, 0.011, 0], [90, 0, 0]), MAT.sole, 'footL');
  // Overlapping instep lames.
  for (const [z, y, w] of [[-0.005, 0.128, 0.05], [0.045, 0.106, 0.055], [0.094, 0.083, 0.059]] as const) {
    S.pair(tube([[X - w * L * 0.92, y * 0.55 * Math.sqrt(L), z * L], [X - w * L * 0.66, y * 0.97 * Math.sqrt(L), z * L], [X + w * L * 0.66, y * 0.97 * Math.sqrt(L), z * L], [X + w * L * 0.92, y * 0.55 * Math.sqrt(L), z * L]], [[0.03 * L, 0.008]], { seg: 6, sub: 3, up: [0, 1, 0.45] }), E, 'footL');
  }
  S.pair(rib([[-0.05 * L, 0], [0.05 * L, 0]], 0.0052, { x: X - 0.05 * L, y: 0.05, z: 0.03, R: 0.112 * L, yaw: 90 }, 0.002), T, 'footL');
  S.pair(rib([[-0.034 * L, 0], [0.034 * L, 0]], 0.0055, { x: X, y: 0.05, z: 0.105 * L, R: 0.082 * L }, 0.012), T, 'footL');
}

/** Pauldron: overlapping faceted domes sliding down the arm, with a lit lip. */
const RIDE: Skin = () => ['armL', 0.45, 'chest'];
function pauldron(S: Sculpt, x: number, y: number, r: number, layers: number, P: Surf, E: Surf, T: Surf, tilt = -24, e = 2.6) {
  for (let i = layers - 1; i >= 0; i--) {
    const k = 1 - i * 0.1;
    const m = at(dome(r * k, r * 0.9 * k, r * 1.12 * k, 1.66, e, 18, 7, 0.03), [x + i * r * 0.1, y - i * r * 0.34, 0], [0, 0, tilt - 8 - i * 9]);
    S.pair(m, i % 2 ? E : P, RIDE);
  }
  const w: Wrap = { x: x - r * 0.15, y: y + r * 0.12, R: r * 1.15, yaw: 72, pitch: -8 };
  S.pair(plate([[-r * 0.55, r * 0.3], [r * 0.55, r * 0.3], [r * 0.72, -r * 0.02], [r * 0.36, -r * 0.4], [-r * 0.36, -r * 0.4], [-r * 0.72, -r * 0.02]], 0.022, w, -0.006), P, RIDE);
  S.pair(rib([[-r * 0.6, -r * 0.05], [-r * 0.32, -r * 0.33], [r * 0.32, -r * 0.33], [r * 0.6, -r * 0.05]], 0.0062, w, 0.017), T, RIDE);
}

/* ================= VEX ================= */
export function vex(): FigureAsset {
  const S = new Sculpt();
  const f = frame({ hipX: 0.122, hipY: 0.985, kneeX: 0.15, kneeY: 0.54, ankleX: 0.166, ankleY: 0.11, shX: 0.288, shY: 1.545, elX: 0.345, elY: 1.235, wrX: 0.375, wrY: 0.985, waistY: 1.11, neckY: 1.64 });
  const sk = skins(f);
  // #ff9900 driven past white clips to yellow, so the emitter colour sits slightly deeper.
  const T = neon('#ff7a00', 2.3);
  const H = neon('#ff7a00', 2);
  const P: Surf = { c: '#14141a', r: 0.42, m: 0.72 };
  const E: Surf = { c: '#26262f', r: 0.36, m: 0.8 };
  limbs(S, { f, under: MAT.black, plate: P, edge: E, trim: T, hot: H, arm: 1.34, fore: 1.3, leg: 1.27 });

  S.add(loft([{ y: 1.0, rx: 0.19, zf: 0.135, zb: 0.14 }, { y: 1.1, rx: 0.176, zf: 0.134, zb: 0.13 }, { y: 1.22, rx: 0.2, zf: 0.146, zb: 0.15 }, { y: 1.38, rx: 0.254, zf: 0.17, zb: 0.178 }, { y: 1.5, rx: 0.268, zf: 0.158, zb: 0.176 }, { y: 1.58, rx: 0.215, zf: 0.12, zb: 0.146 }, { y: 1.64, rx: 0.09, zf: 0.08, zb: 0.095 }], { seg: 36, sub: 5 }), MAT.black, sk.torso);
  const C = (y: number, yaw = 0, R = 0.262): Wrap => ({ y, R, kz: 0.68, yaw });
  const pec: V2[] = [[0.012, 0.085], [0.16, 0.1], [0.205, 0.04], [0.19, -0.05], [0.09, -0.098], [0.012, -0.075]];
  S.pair(plate(pec, 0.034, C(1.445), 0), P, 'chest');
  S.pair(plate([[0.03, 0.06], [0.135, 0.072], [0.17, 0.028], [0.155, -0.03], [0.085, -0.06], [0.03, -0.046]], 0.016, C(1.445), 0.03), E, 'chest');
  S.pair(rib([[0.02, -0.064], [0.088, -0.084], [0.176, -0.044], [0.19, 0.034], [0.155, 0.084]], 0.0058, C(1.445), 0.0345), T, 'chest');
  S.pair(rib([[0.045, 0.03], [0.07, 0.03], [0.09, 0.008]], 0.004, C(1.445), 0.0465), T, 'chest');
  S.add(plate(shield(0.05, 0.1), 0.02, C(1.43), 0.034), E, 'chest');
  S.add(plate(shield(0.026, 0.06), 0.006, C(1.432), 0.053), H, 'chest');
  // Collar guard.
  S.add(loft([{ y: 1.52, rx: 0.2, zf: 0.17, zb: 0.17 }, { y: 1.57, rx: 0.182, zf: 0.156, zb: 0.17 }, { y: 1.625, rx: 0.15, zf: 0.13, zb: 0.158 }, { y: 1.64, rx: 0.135, zf: 0.118, zb: 0.145 }], { seg: 14, sub: 2, arc: [Math.PI / 2 + 0.55, Math.PI * 2.5 - 0.55] }), P, 'chest');
  // Abdominal lames.
  for (let i = 0; i < 4; i++) {
    const w: Wrap = { y: 1.31 - i * 0.056, R: 0.2 - i * 0.004, kz: 0.77 };
    S.pair(plate([[0.006, 0.024], [0.098 - i * 0.006, 0.034], [0.108 - i * 0.006, -0.004], [0.08, -0.028], [0.006, -0.02]], 0.022, w), i % 2 ? E : P, i < 2 ? 'chest' : sk.torso);
    if (i === 1 || i === 2) S.pair(rib([[0.07, 0.012], [0.09, -0.006]], 0.0042, w, 0.023), T, 'chest');
  }
  S.pair(plate([[-0.05, 0.12], [0.05, 0.1], [0.06, -0.02], [0.02, -0.12], [-0.05, -0.1]], 0.024, { y: 1.27, R: 0.21, kz: 0.8, yaw: 82 }), P, 'chest');
  // Back pack.
  S.add(plate(hex(0.24, 0.28, 0.16, 0.3, 0.05), 0.06, C(1.41, 180)), P, 'chest');
  S.pair(plate(cut(0.05, 0.16, 0.014), 0.02, { ...C(1.42, 180), x: 0 }, 0.056), E, 'chest');
  S.pair(rib([[0.075, 0.1], [0.075, -0.06], [0.05, -0.1]], 0.0062, C(1.41, 180), 0.0615), T, 'chest');
  // Hips.
  belt(S, 1.075, 0.196, 0.148, 0.15, MAT.black, MAT.gun, 0.06);
  S.add(rib([[-0.022, 0], [0.022, 0]], 0.006, { y: 1.075, R: 0.196, kz: 0.755 }, 0.013), H, 'pelvis');
  S.add(loft([{ y: 1.06, rx: 0.18, zf: 0.13, zb: 0.14 }, { y: 0.97, rx: 0.2, zf: 0.135, zb: 0.15 }, { y: 0.9, rx: 0.16, zf: 0.12, zb: 0.13 }, { y: 0.86, rx: 0.07, zf: 0.09, zb: 0.09 }], { seg: 30, sub: 4 }), MAT.black, 'pelvis');
  S.add(plate([[-0.05, 0.075], [0.05, 0.075], [0.058, 0.01], [0.024, -0.1], [-0.024, -0.1], [-0.058, 0.01]], 0.028, { y: 0.965, R: 0.16, kz: 0.86 }), P, 'pelvis');
  for (const yaw of [44, 92, 140]) S.pair(plate(hex(0.078, 0.09, 0.06, 0.15, 0.02), 0.026, { y: 0.985, R: 0.206, kz: 0.8, yaw, pitch: -7 }), yaw === 92 ? E : P, 'pelvis');
  S.pair(rib([[-0.022, 0.04], [-0.028, 0.0], [-0.016, -0.055]], 0.005, { y: 0.985, R: 0.206, kz: 0.8, yaw: 44, pitch: -7 }, 0.0265), T, 'pelvis');
  pauldron(S, 0.298, 1.572, 0.166, 3, P, E, T, -24);
  // Helmet.
  const Y = 1.772;
  neck(S, f, MAT.black, Y, 1.3);
  S.add(loft([[-0.12, 0.034, 0.08, 0.02], [-0.1, 0.06, 0.1, 0.05], [-0.05, 0.079, 0.106, 0.09], [0.01, 0.087, 0.107, 0.108], [0.06, 0.084, 0.1, 0.108], [0.1, 0.064, 0.076, 0.086], [0.124, 0.03, 0.036, 0.042], [0.13, 0.006, 0.006, 0.008]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb, z: 0.006, e: 2.35 })), { seg: 36, sub: 5 }), P, 'head');
  const M: Wrap = { y: Y, z: 0.006, R: 0.088, kz: 1.22 };
  // T-shaped visor slit with brow and cheek guards.
  S.add(plate([[-0.086, 0.034], [0.086, 0.034], [0.08, -0.002], [0.026, -0.012], [0.012, -0.052], [-0.012, -0.052], [-0.026, -0.012], [-0.08, -0.002]], 0.007, M, -0.001), MAT.sole, 'head');
  S.add(rib([[-0.076, 0.021], [-0.03, 0.012], [0, 0.007], [0.03, 0.012], [0.076, 0.021]], 0.0085, M, 0.0065), neon('#ff8000', 3), 'head');
  S.add(plate([[-0.092, 0.075], [0, 0.092], [0.092, 0.075], [0.094, 0.036], [0.03, 0.03], [0, 0.022], [-0.03, 0.03], [-0.094, 0.036]], 0.013, M, 0), E, 'head');
  S.pair(plate([[0.03, -0.012], [0.09, 0.0], [0.092, -0.05], [0.056, -0.098], [0.016, -0.106], [0.016, -0.06]], 0.013, M, 0.0), P, 'head');
  S.pair(rib([[0.032, -0.03], [0.05, -0.062], [0.03, -0.09]], 0.003, M, 0.0135), T, 'head');
  S.add(tube([[0, Y + 0.06, 0.112], [0, Y + 0.115, 0.075], [0, Y + 0.134, 0.0], [0, Y + 0.1, -0.09], [0, Y + 0.02, -0.12]], [[0.014, 0.008], [0.017, 0.01], [0.018, 0.01], [0.016, 0.009], [0.01, 0.006]], { seg: 6, sub: 4, up: [0, 0.5, 1] }), E, 'head');
  S.pair(at(cylinder(0.032, 0.036, 0.024, 20), [0.09, Y - 0.01, -0.008], [0, 0, 90]), E, 'head');
  return S.bake(f, 1.95);
}

/* ================= COMBAT BOT ================= */
export function combatBot(): FigureAsset {
  setDetail(0.6);
  const S = new Sculpt();
  const f = frame({ hipX: 0.115, hipY: 0.985, kneeX: 0.142, kneeY: 0.54, ankleX: 0.158, ankleY: 0.11, shX: 0.262, shY: 1.53, elX: 0.32, elY: 1.225, wrX: 0.352, wrY: 0.965, waistY: 1.1, neckY: 1.62 });
  const sk = skins(f);
  const T = neon(RED, 3);
  const H = neon(RED, 2.4);
  const P: Surf = { c: '#22252f', r: 0.34, m: 0.85 };
  const E: Surf = { c: '#3a3e4b', r: 0.32, m: 0.9 };
  const U: Surf = { c: '#0b0c11', r: 0.42, m: 0.8 };
  limbs(S, { f, under: U, plate: P, edge: E, trim: T, hot: H, arm: 1.2, fore: 1.16, leg: 1.12 });
  S.add(loft([{ y: 1.0, rx: 0.13, zf: 0.1, zb: 0.1 }, { y: 1.1, rx: 0.112, zf: 0.094, zb: 0.094 }, { y: 1.2, rx: 0.135, zf: 0.108, zb: 0.112 }, { y: 1.36, rx: 0.22, zf: 0.145, zb: 0.155 }, { y: 1.48, rx: 0.235, zf: 0.14, zb: 0.158 }, { y: 1.57, rx: 0.15, zf: 0.1, zb: 0.12 }, { y: 1.62, rx: 0.07, zf: 0.07, zb: 0.075 }], { seg: 32, sub: 5, bump: (_a, y) => (y < 1.22 ? 0.004 * Math.sin(y * 130) : 0) }), U, sk.torso);
  const C = (y: number, yaw = 0): Wrap => ({ y, R: 0.235, kz: 0.66, yaw });
  S.pair(plate([[0.034, 0.09], [0.15, 0.105], [0.19, 0.04], [0.17, -0.05], [0.09, -0.105], [0.05, -0.05], [0.05, 0.03]], 0.034, C(1.435)), P, 'chest');
  S.pair(plate([[0.07, 0.066], [0.14, 0.072], [0.158, 0.03], [0.142, -0.026], [0.09, -0.06], [0.074, -0.02]], 0.014, C(1.435), 0.031), E, 'chest');
  S.pair(rib([[0.06, 0.06], [0.06, -0.044], [0.094, -0.092], [0.158, -0.046]], 0.0048, C(1.435), 0.0345), T, 'chest');
  // Reactor core.
  const core = (R: number, y: number, z: number) => {
    S.add(at(cylinder(R * 1.35, R * 1.5, 0.05, 24), [0, y, z], [90, 0, 0]), E, 'chest');
    S.add(at(cylinder(R * 1.08, R * 1.08, 0.054, 24), [0, y, z + 0.002], [90, 0, 0]), U, 'chest');
    S.add(at(torus(R * 0.86, R * 0.12, 32), [0, y, z + 0.03]), T, 'chest');
    S.add(at(ball(R * 0.52, 16), [0, y, z + 0.022], [0, 0, 0], [1, 1, 0.6]), neon('#ff4a30', 3.5), 'chest');
  };
  core(0.04, 1.42, 0.152);
  for (let i = 0; i < 3; i++) S.pair(plate([[0.006, 0.026], [0.074 - i * 0.008, 0.034], [0.08 - i * 0.01, -0.006], [0.05, -0.026], [0.006, -0.02]], 0.02, { y: 1.29 - i * 0.062, R: 0.155 - i * 0.016, kz: 0.82 }), i % 2 ? E : P, i ? sk.torso : 'chest');
  S.pair(tube([[0.12, 1.28, 0.05], [0.122, 1.17, 0.06], [0.118, 1.06, 0.045]], [0.013], { seg: 10, sub: 4 }), E, sk.torso);
  S.add(plate(hex(0.24, 0.26, 0.14, 0.26, 0.04), 0.05, C(1.42, 180)), P, 'chest');
  S.pair(rib([[0.06, 0.08], [0.06, -0.06]], 0.006, C(1.42, 180), 0.0515), T, 'chest');
  S.add(loft([{ y: 1.09, rx: 0.135, zf: 0.11, zb: 0.112 }, { y: 1.05, rx: 0.165, zf: 0.126, zb: 0.13 }, { y: 0.98, rx: 0.17, zf: 0.124, zb: 0.134 }, { y: 0.9, rx: 0.12, zf: 0.1, zb: 0.105 }, { y: 0.87, rx: 0.05, zf: 0.07, zb: 0.07 }], { seg: 20, sub: 3 }), P, 'pelvis');
  S.add(plate([[-0.042, 0.07], [0.042, 0.07], [0.05, 0.01], [0.02, -0.09], [-0.02, -0.09], [-0.05, 0.01]], 0.026, { y: 0.985, R: 0.14, kz: 0.9 }), E, 'pelvis');
  S.add(rib([[-0.02, 0.03], [0.02, 0.03]], 0.005, { y: 0.985, R: 0.14, kz: 0.9 }, 0.027), T, 'pelvis');
  S.pair(plate(hex(0.09, 0.105, 0.066, 0.13, 0.02), 0.026, { y: 0.985, R: 0.17, kz: 0.86, yaw: 78, pitch: -8 }), P, 'pelvis');
  pauldron(S, 0.292, 1.56, 0.142, 3, P, E, T, -24, 2.15);
  // Skull-like helm with twin eye slits.
  const Y = 1.74;
  neck(S, f, U, Y, 1.05);
  S.add(loft([[-0.11, 0.03, 0.07, 0.02], [-0.085, 0.05, 0.088, 0.045], [-0.03, 0.062, 0.094, 0.08], [0.03, 0.07, 0.096, 0.095], [0.07, 0.064, 0.082, 0.088], [0.1, 0.042, 0.052, 0.062], [0.112, 0.01, 0.012, 0.014]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb, z: 0.006, e: 2.5 })), { seg: 32, sub: 4 }), P, 'head');
  const M: Wrap = { y: Y, z: 0.006, R: 0.07, kz: 1.37 };
  S.add(plate([[-0.064, 0.026], [0.064, 0.026], [0.056, -0.014], [-0.056, -0.014]], 0.006, M, -0.001), MAT.sole, 'head');
  S.pair(plate([[0.01, 0.002], [0.052, 0.017], [0.05, 0.004], [0.014, -0.009]], 0.005, M, 0.004), neon(RED, 3.5), 'head');
  S.add(plate([[-0.07, 0.062], [0, 0.082], [0.07, 0.062], [0.072, 0.03], [0, 0.012], [-0.072, 0.03]], 0.015, M), E, 'head');
  S.pair(plate([[0.022, -0.014], [0.07, 0.004], [0.068, -0.046], [0.04, -0.086], [0.014, -0.094]], 0.012, M), P, 'head');
  for (let i = 0; i < 3; i++) S.add(rib([[-0.013, -0.038 - i * 0.015], [0.013, -0.038 - i * 0.015]], 0.0032, M, 0.004), MAT.sole, 'head');
  S.pair(at(cylinder(0.026, 0.03, 0.022, 18), [0.073, Y + 0.0, -0.006], [0, 0, 90]), E, 'head');
  setDetail(1);
  return S.bake(f, 1.88);
}

/* ================= TITAN BOT ================= */
export function titanBot(): FigureAsset {
  setDetail(0.6);
  const S = new Sculpt();
  const f = frame({ hipX: 0.19, hipY: 0.93, kneeX: 0.25, kneeY: 0.51, ankleX: 0.285, ankleY: 0.125, shX: 0.46, shY: 1.47, elX: 0.57, elY: 1.13, wrX: 0.61, wrY: 0.8, waistY: 1.06, neckY: 1.56 });
  const sk = skins(f);
  const T = neon(RED, 3);
  const H = neon(RED, 2.4);
  const P: Surf = { c: '#262932', r: 0.36, m: 0.85 };
  const E: Surf = { c: '#434754', r: 0.33, m: 0.9 };
  const U: Surf = { c: '#0b0c11', r: 0.42, m: 0.8 };
  limbs(S, { f, under: U, plate: P, edge: E, trim: T, hot: H, arm: 2.0, fore: 2.15, leg: 1.85 });
  // Piston rams along the arms and calves.
  for (const z of [0.09, -0.09]) {
    S.pair(tube([[0.5, 1.38, z], [0.555, 1.19, z * 1.15]], [0.026], { seg: 12 }), U, 'armL');
    S.pair(tube([[0.515, 1.33, z * 1.02], [0.56, 1.17, z * 1.15]], [0.014], { seg: 12 }), MAT.steel, 'armL');
  }
  S.pair(tube([[0.27, 0.46, -0.14], [0.285, 0.2, -0.13]], [0.024], { seg: 12 }), MAT.steel, 'shinL');
  S.add(loft([{ y: 0.94, rx: 0.21, zf: 0.16, zb: 0.17 }, { y: 1.04, rx: 0.2, zf: 0.165, zb: 0.17 }, { y: 1.16, rx: 0.27, zf: 0.2, zb: 0.21 }, { y: 1.32, rx: 0.39, zf: 0.25, zb: 0.27 }, { y: 1.47, rx: 0.41, zf: 0.235, zb: 0.29 }, { y: 1.58, rx: 0.29, zf: 0.16, zb: 0.25 }, { y: 1.64, rx: 0.14, zf: 0.1, zb: 0.17 }], { seg: 36, sub: 5, bump: (_a, y) => (y < 1.18 ? 0.006 * Math.sin(y * 100) : 0) }), U, sk.torso);
  const C = (y: number, yaw = 0): Wrap => ({ y, R: 0.41, kz: 0.61, yaw });
  S.pair(plate([[0.11, 0.13], [0.27, 0.15], [0.34, 0.06], [0.31, -0.07], [0.17, -0.15], [0.105, -0.08]], 0.055, C(1.41)), P, 'chest');
  S.pair(plate([[0.15, 0.09], [0.25, 0.1], [0.285, 0.045], [0.26, -0.035], [0.18, -0.08], [0.148, -0.03]], 0.025, C(1.41), 0.05), E, 'chest');
  S.pair(rib([[0.12, 0.1], [0.115, -0.066], [0.175, -0.13], [0.29, -0.066]], 0.0085, C(1.41), 0.056), T, 'chest');
  // Reactor: a barred furnace window.
  S.add(plate(hex(0.2, 0.225, 0.13, 0.2, 0.03), 0.05, C(1.38)), E, 'chest');
  S.add(plate(hex(0.15, 0.17, 0.095, 0.15, 0.022), 0.012, C(1.38), 0.046), neon('#ff2a14', 2.4), 'chest');
  for (let i = -1; i <= 1; i++) S.add(rib([[-0.082 + Math.abs(i) * 0.01, i * 0.04], [0.082 - Math.abs(i) * 0.01, i * 0.04]], 0.0085, C(1.38), 0.062), U, 'chest');
  S.add(at(torus(0.026, 0.006, 24), [0, 1.38, 0.32]), neon('#ff6a40', 3.5), 'chest');
  for (let i = 0; i < 3; i++) S.pair(plate([[0.01, 0.036], [0.15 - i * 0.02, 0.046], [0.165 - i * 0.022, -0.008], [0.11, -0.04], [0.01, -0.03]], 0.034, { y: 1.215 - i * 0.082, R: 0.27 - i * 0.024, kz: 0.78 }), i % 2 ? E : P, i ? sk.torso : 'chest');
  S.pair(rib([[0.07, 0.008], [0.12, 0.016]], 0.0065, { y: 1.133, R: 0.246, kz: 0.78 }, 0.0355), T, sk.torso);
  S.add(plate(hex(0.44, 0.5, 0.3, 0.38, 0.05), 0.11, C(1.42, 180)), P, 'chest');
  for (const x of [0.13]) {
    S.pair(at(cylinder(0.055, 0.065, 0.2, 18), [x, 1.6, -0.27], [-18, 0, 0]), E, 'chest');
    S.pair(at(cylinder(0.04, 0.04, 0.205, 18), [x, 1.602, -0.27], [-18, 0, 0]), H, 'chest');
  }
  S.add(loft([{ y: 1.06, rx: 0.23, zf: 0.18, zb: 0.19 }, { y: 1.0, rx: 0.27, zf: 0.2, zb: 0.21 }, { y: 0.91, rx: 0.26, zf: 0.19, zb: 0.2 }, { y: 0.83, rx: 0.16, zf: 0.15, zb: 0.15 }, { y: 0.79, rx: 0.07, zf: 0.1, zb: 0.1 }], { seg: 18, sub: 3 }), P, 'pelvis');
  S.add(plate([[-0.07, 0.1], [0.07, 0.1], [0.085, 0.01], [0.035, -0.13], [-0.035, -0.13], [-0.085, 0.01]], 0.045, { y: 0.92, R: 0.22, kz: 0.9 }), E, 'pelvis');
  S.add(rib([[-0.034, 0.03], [0, 0.006], [0.034, 0.03]], 0.008, { y: 0.92, R: 0.22, kz: 0.9 }, 0.046), T, 'pelvis');
  S.pair(plate(hex(0.16, 0.19, 0.12, 0.2, 0.03), 0.045, { y: 0.93, R: 0.26, kz: 0.86, yaw: 72, pitch: -10 }), P, 'pelvis');
  // Colossal shoulders.
  pauldron(S, 0.5, 1.53, 0.265, 3, P, E, T, -18, 2.7);
  S.pair(plate(cut(0.15, 0.11, 0.03), 0.03, { x: 0.47, y: 1.6, R: 0.3, yaw: 34, pitch: -24 }, 0.0), E, 'armL');
  // Low-slung head between the collars.
  const Y = 1.655;
  const Z = 0.125;
  S.add(loft([{ y: 1.52, rx: 0.13, zf: 0.12, zb: 0.12, z: 0.06 }, { y: 1.6, rx: 0.09, zf: 0.085, zb: 0.1, z: 0.09 }, { y: 1.65, rx: 0.07, zf: 0.07, zb: 0.09, z: 0.11 }], { seg: 20, sub: 3 }), U, 'head');
  S.add(loft([[-0.1, 0.045, 0.08, 0.04], [-0.07, 0.066, 0.1, 0.07], [0, 0.083, 0.108, 0.1], [0.05, 0.08, 0.1, 0.1], [0.085, 0.056, 0.07, 0.075], [0.1, 0.016, 0.02, 0.02]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb, z: Z, e: 3 })), { seg: 28, sub: 3 }), P, 'head');
  const M: Wrap = { y: Y, z: Z, R: 0.084, kz: 1.28 };
  S.add(plate([[-0.08, 0.03], [0.08, 0.03], [0.074, -0.014], [-0.074, -0.014]], 0.007, M, -0.001), MAT.sole, 'head');
  S.add(rib([[-0.068, 0.014], [0, 0.004], [0.068, 0.014]], 0.009, M, 0.007), neon(RED, 3.5), 'head');
  S.add(plate([[-0.086, 0.076], [0, 0.092], [0.086, 0.076], [0.09, 0.034], [0, 0.02], [-0.09, 0.034]], 0.022, M), E, 'head');
  S.add(plate([[-0.056, -0.018], [0.056, -0.018], [0.05, -0.07], [0.024, -0.095], [-0.024, -0.095], [-0.05, -0.07]], 0.018, M), E, 'head');
  S.pair(plate([[-0.06, 0.09], [0.07, 0.06], [0.08, -0.05], [-0.05, -0.07]], 0.03, { x: 0.02, y: 1.6, z: 0.04, R: 0.19, yaw: 62, pitch: 10 }), P, 'chest');
  setDetail(1);
  return S.bake(f, 1.78);
}

/* ================= ELITE HUNTER ================= */
export function eliteHunter(): FigureAsset {
  setDetail(0.72);
  const S = new Sculpt();
  const f = frame({ shX: 0.208, elX: 0.252, wrX: 0.28, hipY: 0.99, kneeY: 0.54 });
  const sk = skins(f);
  const T = neon(RED, 3);
  const robe: Surf = { c: '#0f0d12', r: 0.55, m: 0.7 };
  const wrap: Surf = { c: '#17131a', r: 0.53, m: 0.7 };
  const P: Surf = { c: '#1d1b23', r: 0.35, m: 0.8 };
  const Y = HEAD_Y + 0.02;
  S.add(loft([[-0.12, 0.02, 0.07, 0.01], [-0.06, 0.056, 0.088, 0.06], [0.0, 0.068, 0.09, 0.085], [0.07, 0.062, 0.076, 0.08], [0.11, 0.02, 0.03, 0.03]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb })), { seg: 26, sub: 4 }), { c: '#050507', r: 0.5, m: 0.6 }, 'head');
  const M: Wrap = { y: Y - 0.04, R: 0.068, kz: 1.34 };
  S.add(plate([[-0.034, 0.03], [0.034, 0.03], [0.04, -0.01], [0.014, -0.08], [-0.014, -0.08], [-0.04, -0.01]], 0.014, M), P, 'head');
  for (const x of [-0.014, 0, 0.014]) S.add(rib([[x, 0.012], [x * 0.7, -0.05]], 0.0022, M, 0.0145), MAT.sole, 'head');
  S.pair(plate([[0.009, 0.045], [0.056, 0.072], [0.049, 0.05], [0.019, 0.034]], 0.005, M, 0.0075), neon('#ff2020', 3.5), 'head');
  hood(S, Y, robe, { c: '#010102', r: 1, m: 0 }, undefined, 1.12);
  S.add(loft([{ y: 0.98, rx: 0.15, zf: 0.102, zb: 0.11 }, { y: 1.09, rx: 0.138, zf: 0.1, zb: 0.102 }, { y: 1.22, rx: 0.156, zf: 0.114, zb: 0.118 }, { y: 1.36, rx: 0.182, zf: 0.128, zb: 0.134 }, { y: 1.45, rx: 0.184, zf: 0.12, zb: 0.13 }, { y: 1.52, rx: 0.13, zf: 0.085, zb: 0.1 }, { y: 1.57, rx: 0.07, zf: 0.06, zb: 0.07 }], { seg: 34, sub: 5, bump: folds(0.003, [1.12], 1) }), robe, sk.torso);
  const C: Wrap = { y: 1.37, R: 0.184, kz: 0.71 };
  S.pair(plate([[0.012, 0.062], [0.1, 0.064], [0.13, 0.01], [0.09, -0.07], [0.012, -0.045]], 0.018, C), P, 'chest');
  S.pair(rib([[0.016, -0.036], [0.086, -0.058], [0.118, 0.008]], 0.0034, C, 0.0185), T, 'chest');
  S.add(plate(shield(0.046, 0.08), 0.02, { ...C, y: 1.385 }, 0.004), MAT.gun, 'chest');
  S.add(plate(shield(0.026, 0.05), 0.006, { ...C, y: 1.387 }, 0.023), T, 'chest');
  for (let i = 0; i < 4; i++) S.pair(plate([[0.006, 0.02], [0.066 - i * 0.004, 0.028], [0.072 - i * 0.005, 0.0], [0.006, -0.012]], 0.012, { y: 1.265 - i * 0.047, R: 0.158 - i * 0.004, kz: 0.735 }), P, i < 2 ? 'chest' : sk.torso);
  scarf(S, f, wrap, 0.215, 1.485);
  belt(S, 1.065, 0.156, 0.117, 0.118, MAT.black, MAT.gun, 0.05);
  S.pair(arm(f, 1.08, 1.1, 0, { bump: folds(0.0045, [1.3, 1.18], 4), sub: 5 }), robe, sk.arm);
  for (let i = 0; i < 2; i++) S.pair(at(dome(0.104 - i * 0.008, 0.07, 0.108 - i * 0.008, 1.42, 2.2, 14, 5), [0.23 + i * 0.024, 1.505 - i * 0.056, 0], [0, 0, -36 - i * 14]), i ? MAT.gun : P, 'armL');
  S.pair(plate([[-0.066, 0.03], [0.066, 0.045], [0.11, 0.1], [0.07, -0.02], [0, -0.055], [-0.07, -0.02]], 0.013, { x: 0.2, y: 1.48, R: 0.126, yaw: 76 }, 0.003), P, 'armL');
  S.pair(rib([[-0.06, -0.014], [0, -0.044], [0.062, -0.012], [0.096, 0.078]], 0.0036, { x: 0.2, y: 1.48, R: 0.126, yaw: 76 }, 0.0165), T, 'armL');
  const b: Wrap = { x: ax(f, 1.075), y: 1.075, R: 0.054, yaw: 90, taper: 0.09 };
  S.pair(plate([[-0.048, 0.08], [0.048, 0.1], [0.06, 0.02], [0.036, -0.09], [-0.036, -0.09], [-0.054, 0.01]], 0.016, b), P, 'foreL');
  S.pair(plate([[-0.01, 0.12], [0.016, 0.19], [0.022, 0.02], [0.01, -0.05], [-0.012, -0.05]], 0.022, { ...b, yaw: 122 }, 0.01), MAT.gun, 'foreL');
  S.pair(rib([[-0.03, 0.055], [-0.034, 0.0], [-0.02, -0.07]], 0.0036, b, 0.0165), T, 'foreL');
  hand(S, f, MAT.black, 1.02, 1.05, MAT.black, P);
  S.add(loft([{ y: 1.06, rx: 0.146, zf: 0.104, zb: 0.108 }, { y: 0.96, rx: 0.16, zf: 0.108, zb: 0.122 }, { y: 0.88, rx: 0.13, zf: 0.1, zb: 0.11 }, { y: 0.86, rx: 0.06, zf: 0.06, zb: 0.06 }], { seg: 28, sub: 4 }), robe, 'pelvis');
  S.pair(leg(f, { thigh: 1.05, knee: 1.05, calf: 1.08, ankle: 1.25, hem: 0.12 }, { bump: folds(0.005, [0.6, 0.4], 6), sub: 5 }), robe, sk.leg);
  S.pair(plate([[-0.034, 0.05], [0, 0.08], [0.034, 0.05], [0.042, 0], [0, -0.065], [-0.042, 0]], 0.018, { x: f.kneeX, y: 0.55, R: 0.076 }), MAT.gun, 'shinL');
  S.pair(plate([[-0.034, 0.13], [0.034, 0.13], [0.044, 0.05], [0.024, -0.13], [-0.024, -0.13], [-0.044, 0.05]], 0.015, { x: 0.119, y: 0.34, z: -0.006, R: 0.064 }), P, 'shinL');
  S.pair(rib([[0, 0.09], [0, -0.09]], 0.003, { x: 0.119, y: 0.34, z: -0.006, R: 0.064 }, 0.0155), T, 'shinL');
  coat(S, f, robe, { hem: 0.1, from: 52, flare: 0.62, tatter: 0.095, seed: 9, lining: { c: '#2a0509', r: 0.55, m: 0.55 } });
  sneaker(S, f, { upper: MAT.black, sole: MAT.sole, glow: { c: '#1a1216', r: 0.4, m: 0.7 }, trim: MAT.gun, k: 1.03, high: 0.24, chunky: 0.7 });
  // Energy sabre in the right hand: red sheath of light around a white-hot core.
  const X = f.wrX - 0.018;
  const HY = f.wrY - 0.098;
  const blade: Skin = 'handL';
  const lay = (g: THREE.BufferGeometry, z: number) => at(g, [X, HY, z], [90, 0, 0]);
  S.right(lay(cylinder(0.0145, 0.0165, 0.23, 14), 0.02), MAT.gun, blade);
  for (const z of [-0.07, -0.03, 0.05]) S.right(at(torus(0.0168, 0.0032, 16), [X, HY, z]), MAT.black, blade);
  S.right(at(plate([[-0.05, 0.012], [0.05, 0.012], [0.032, -0.012], [-0.032, -0.012]], 0.022, { y: 0, z: -0.4, R: 0.4 }), [X, HY, 0.135], [0, 0, 90]), MAT.gun, blade);
  const edge = (w: number, t: number, len: number): THREE.BufferGeometry => tube([[X, HY, 0.15], [X, HY, 0.2], [X, HY, 0.2 + len * 0.8], [X, HY + w * 0.5, 0.2 + len]], [[t, w], [t, w], [t, w * 0.86], [0.0005, 0.0005]], { seg: 4, round: false, up: [0, 1, 0] });
  S.right(edge(0.02, 0.0068, 1.06), neon(RED, 3.5), blade);
  S.right(edge(0.0085, 0.0082, 1.02), neon('#fff1ea', 3.4), blade);
  setDetail(1);
  return S.bake(f, 2);
}

/* ================= SECURITY DRONE ================= */
export interface DroneAsset { body: THREE.BufferGeometry; rotor: THREE.BufferGeometry; mounts: { x: number; y: number; z: number; rx: number; rz: number }[] }
export function securityDrone(): DroneAsset {
  setDetail(0.8);
  const S = new Sculpt();
  const b: Skin = 'pelvis';
  const T = neon(RED, 3);
  const P: Surf = { c: '#1d1f27', r: 0.35, m: 0.85 };
  const E: Surf = { c: '#363a46', r: 0.32, m: 0.9 };
  const U: Surf = { c: '#0b0c11', r: 0.42, m: 0.8 };
  // Armoured wedge hull, long axis +Z.
  S.add(at(loft([[-0.42, 0.05, 0.04, 0.03], [-0.36, 0.15, 0.1, 0.07], [-0.1, 0.24, 0.15, 0.12], [0.16, 0.23, 0.14, 0.13], [0.32, 0.17, 0.11, 0.12], [0.38, 0.12, 0.08, 0.09]].map(([y, rx, zb, zf]) => ({ y, rx, zb, zf, e: 3 })), { seg: 24, sub: 3 }), [0, 0, 0], [90, 0, 0]), P, b);
  const top = (pts: V2[], d: number, y: number, z: number, tilt: number, s: Surf) => S.add(at(plate(pts, d, { y: 0, R: 0.42 }), [0, y, z], [tilt, 0, 0]), s, b);
  top([[-0.12, 0.2], [0.12, 0.2], [0.17, 0.04], [0.1, -0.2], [-0.1, -0.2], [-0.17, 0.04]], 0.05, -0.275, 0.02, -90, E);
  S.pair(plate([[-0.16, 0.05], [0.12, 0.07], [0.18, 0.0], [0.08, -0.06], [-0.14, -0.05]], 0.035, { y: 0.03, R: 0.24, yaw: 90, z: -0.02, x: -0.02 }), P, b);
  S.pair(rib([[-0.13, 0.0], [0.05, 0.014], [0.12, 0.0]], 0.007, { y: 0.03, R: 0.24, yaw: 90, z: -0.02, x: -0.02 }, 0.0355), T, b);
  // Targeting eye.
  S.add(at(cylinder(0.12, 0.135, 0.1, 28), [0, -0.01, 0.38], [90, 0, 0]), E, b);
  S.add(at(cylinder(0.098, 0.098, 0.106, 28), [0, -0.01, 0.382], [90, 0, 0]), U, b);
  S.add(at(torus(0.108, 0.0075, 36), [0, -0.01, 0.434]), T, b);
  S.add(at(torus(0.062, 0.006, 30), [0, -0.01, 0.44]), T, b);
  S.add(at(ball(0.048, 18), [0, -0.01, 0.425], [0, 0, 0], [1, 1, 0.7]), neon('#ff3a22', 3.5), b);
  // Under-slung cannons and tail fin.
  S.pair(at(cylinder(0.024, 0.03, 0.34, 14), [0.12, -0.15, 0.2], [90, 0, 0]), E, b);
  S.pair(at(cylinder(0.014, 0.014, 0.345, 12), [0.12, -0.15, 0.205], [90, 0, 0]), T, b);
  S.add(at(plate([[-0.11, -0.06], [0.05, -0.06], [0.1, 0.14], [0.06, 0.15]], 0.02, { y: 0, R: 5 }), [0.01, 0.17, -0.3], [0, 90, 0]), P, b);
  S.add(tube([[0, 0.12, -0.1], [0.0, 0.24, -0.16], [0.0, 0.34, -0.26]], [0.006, 0.005, 0.002], { seg: 6 }), MAT.steel, b);
  const mounts: DroneAsset['mounts'] = [];
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const m = { x: x * 0.7, y: 0.1, z: z * 0.4 - 0.02, rx: z * 9, rz: x * -15 };
    mounts.push(m);
    const p: [number, number, number] = [m.x, m.y, m.z];
    const rot: [number, number, number] = [m.rx, 0, m.rz];
    // Swept arm.
    S.add(tube([[x * 0.17, 0.03, z * 0.16], [x * 0.34, 0.09, z * 0.27], [x * 0.52, 0.1, z * 0.36]], [[0.045, 0.028], [0.038, 0.024], [0.03, 0.02]], { seg: 6, sub: 3, up: [0, 1, 0] }), P, b);
    S.add(tube([[x * 0.24, 0.083, z * 0.21], [x * 0.36, 0.117, z * 0.28], [x * 0.48, 0.124, z * 0.34]], [[0.006, 0.004]], { seg: 4, sub: 3, up: [0, 1, 0] }), T, b);
    const local = (g: THREE.BufferGeometry, q: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0]) => at(at(g, q, r), p, rot);
    // Duct: aerofoil ring with lit inner lip.
    S.add(local(toDuct(0.215, 0.036, 0.085)), P, b);
    S.add(local(torus(0.196, 0.0062, 44), [0, 0.032, 0], [90, 0, 0]), T, b);
    S.add(local(torus(0.224, 0.0035, 44), [0, -0.036, 0], [90, 0, 0]), T, b);
    S.add(local(cylinder(0.032, 0.026, 0.07, 16)), E, b);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; S.add(local(tube([[Math.cos(a) * 0.02, -0.02, Math.sin(a) * 0.02], [Math.cos(a) * 0.2, -0.02, Math.sin(a) * 0.2]], [[0.009, 0.004]], { seg: 4, up: [0, 1, 0] })), U, b); }
  }
  const body = S.bake(frame(), 0.6).geometry;
  const R = new Sculpt();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    R.add(at(tube([[0.028, 0, 0], [0.1, 0.004, 0.012], [0.186, 0, 0.004]], [[0.016, 0.0025], [0.026, 0.002], [0.017, 0.0015]], { seg: 6, sub: 3, up: [0, 1, 0.45] }), [0, 0.014, 0], [0, (a * 180) / Math.PI, 0]), MAT.gun, b);
  }
  setDetail(1);
  return { body, rotor: R.bake(frame(), 0.1).geometry, mounts };
}

function toDuct(R: number, w: number, h: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    pts.push(new THREE.Vector2(R + Math.cos(a) * w * 0.5 * (1 - 0.25 * Math.sin(a)), Math.sin(a) * h * 0.5));
  }
  return new THREE.LatheGeometry(pts, 36);
}
