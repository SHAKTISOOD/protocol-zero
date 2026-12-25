/** The five playable characters, sculpted from the reference sheet. */
import * as THREE from 'three';
import {
  arm, belt, coat, cut, dome, emblem, folds, hand, head, HEAD_Y, hex, hood, inset, leg, lock, neck, scalp, scarf, shield, sneaker, tri,
} from './parts';
import {
  at, ball, cylinder, frame, loft, MAT, neon, plate, rib, rng, Sculpt, sheet, skins, torus, trim, tube,
  type FigureAsset, type Frame, type Surf, type V2, type V3, type Wrap,
} from './sculpt';

const CYAN = '#00e5ff';
const MAGENTA = '#ff00a8';

/** Wrap centred on the thigh or shin at height y. */
const onLeg = (f: Frame, y: number, R: number, yaw: number, extra: Partial<Wrap> = {}): Wrap => {
  const x = y > f.kneeY ? THREE.MathUtils.mapLinear(y, f.hipY, f.kneeY, f.hipX, f.kneeX) : THREE.MathUtils.mapLinear(y, f.kneeY, f.ankleY, f.kneeX, f.ankleX);
  return { x, y, z: y < f.kneeY ? -0.006 : 0, R, yaw, ...extra };
};
const onArm = (f: Frame, y: number, R: number, yaw: number, extra: Partial<Wrap> = {}): Wrap => {
  const x = y > f.elY ? THREE.MathUtils.mapLinear(y, f.shY, f.elY, f.shX, f.elX) : THREE.MathUtils.mapLinear(y, f.elY, f.wrY, f.elX, f.wrX);
  return { x, y, R, yaw, ...extra };
};

/* ================= THE PROTAGONIST ================= */
export function runner(): FigureAsset {
  const S = new Sculpt();
  const f = frame({ shX: 0.205, elX: 0.25, wrX: 0.275 });
  const sk = skins(f);
  const cy = neon(CYAN, 2.6);
  const mg = neon(MAGENTA, 2.6);
  const jacket: Surf = { c: '#10131d', r: 0.5, m: 0.7 };
  const purple: Surf = { c: '#3a0f3c', r: 0.45, m: 0.65 };

  /* head */
  head(S, f, { brow: MAT.hair });
  const Y = HEAD_Y;
  // Half-face tactical mask: moulded shell with a centre ridge, filters and straps.
  const bump = (a: number, y: number) => 0.013 * Math.exp(-(((a - Math.PI / 2) / 0.24) ** 2)) * Math.max(0, 1 - Math.abs(y - (Y - 0.045)) / 0.07) + 0.004 * Math.exp(-(((Math.abs(a - Math.PI / 2) - 0.75) / 0.25) ** 2));
  S.add(loft([[-0.124, 0.018, 0.078, 0.02], [-0.112, 0.04, 0.095, 0.03], [-0.085, 0.058, 0.101, 0.05], [-0.05, 0.0695, 0.1005, 0.06], [-0.022, 0.0745, 0.1, 0.06], [-0.004, 0.0765, 0.0995, 0.06]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb, z: 0.008 })), { seg: 52, sub: 5, arc: [-0.12, Math.PI + 0.12], bump }), { c: '#0a0b10', r: 0.4, m: 0.6 }, 'head');
  const M: Wrap = { y: Y - 0.055, z: 0.008, R: 0.07, kz: 1.44 };
  S.pair(plate([[0.03, 0.022], [0.066, 0.036], [0.082, 0.02], [0.074, -0.022], [0.034, -0.03]], 0.006, M, 0.002), MAT.gun, 'head');
  for (const i of [0, 1, 2]) S.pair(rib([[0.042 + i * 0.011, 0.016], [0.04 + i * 0.011, -0.016]], 0.0018, M, 0.0095), MAT.sole, 'head');
  S.add(rib([[-0.052, 0.046], [-0.02, 0.0505], [0, 0.056], [0.02, 0.0505], [0.052, 0.046]], 0.002, M, 0.011), MAT.gun, 'head');
  S.add(loft([{ y: Y - 0.012, rx: 0.079, zf: 0.09, zb: 0.108 }, { y: Y - 0.026, rx: 0.078, zf: 0.09, zb: 0.106 }], { seg: 34, sub: 1, arc: [Math.PI - 0.1, Math.PI * 2 + 0.1] }), MAT.black, 'head');
  // Swept, spiky hair.
  scalp(S, Y, MAT.hair);
  const r = rng(4242);
  const J = (v: number) => (r() - 0.5) * v;
  // Fringe falls over the brow, the crown lifts in loose spikes, sides and nape lie flatter.
  for (let i = 0; i < 13; i++) { const az = -66 + i * 11; S.add(lock(Y, az + J(6), 52 + J(8), 0.092 + r() * 0.024, [0.3 + J(0.5), -0.42 + J(0.2), 0.5], 0.0185, 0.4), MAT.hair, 'head'); }
  for (let i = 0; i < 9; i++) { const az = -48 + i * 12; S.add(lock(Y, az + J(8), 64 + J(8), 0.108 + r() * 0.03, [0.45 + J(0.8), 0.42 + J(0.3), 0.42], 0.0215, 0.24), MAT.hair, 'head'); }
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 20 - ring * 4; i++) {
    const az = (i * 360) / (20 - ring * 4) + ring * 17 + J(14);
    const a = (az * Math.PI) / 180;
    const side = Math.abs(Math.sin(a)) * (ring === 0 ? 1 : 0.4);
    S.add(lock(Y, az, 46 + ring * 16 + J(8), (0.09 + r() * 0.036) * (1 - side * 0.3), [Math.sin(a) * 0.36 + 0.22 + J(0.6), 0.55 - side * 0.5 + J(0.3), Math.cos(a) * 0.4 + 0.1 + J(0.5)], 0.0155 + r() * 0.006, 0.26), MAT.hair, 'head');
  }
  for (let i = 0; i < 9; i++) S.add(lock(Y, i * 40 + J(20), 86 + J(8), 0.098 + r() * 0.03, [0.25 + J(1), 0.5, 0.12 + J(1)], 0.018, 0.3), MAT.hair, 'head');
  for (let i = 0; i < 26; i++) { const az = 76 + i * 8.1; const a = (az * Math.PI) / 180; S.add(lock(Y, az + J(5), 12 + (i % 3) * 17 + J(6), 0.078 + r() * 0.026, [Math.sin(a) * 0.42 + J(0.3), -0.42 + J(0.3), Math.cos(a) * 0.36], 0.021, 0.28), MAT.hair, 'head'); }

  /* torso: fitted tee under an open cropped jacket */
  S.add(loft([{ y: 0.98, rx: 0.15, zf: 0.1, zb: 0.108 }, { y: 1.06, rx: 0.142, zf: 0.1, zb: 0.1 }, { y: 1.16, rx: 0.146, zf: 0.106, zb: 0.104 }, { y: 1.28, rx: 0.166, zf: 0.118, zb: 0.12 }, { y: 1.39, rx: 0.178, zf: 0.126, zb: 0.128 }, { y: 1.47, rx: 0.16, zf: 0.104, zb: 0.118 }, { y: 1.53, rx: 0.1, zf: 0.068, zb: 0.09 }, { y: 1.565, rx: 0.062, zf: 0.054, zb: 0.066 }], {
    seg: 40, sub: 6, bump: (a, y) => { const n = Math.abs(a - Math.PI / 2); return 0.008 * Math.exp(-(((n - 0.55) / 0.35) ** 2) - ((y - 1.385) / 0.05) ** 2) - 0.005 * Math.exp(-((n / 0.1) ** 2)) * (y > 1.1 && y < 1.46 ? 1 : 0) + 0.0022 * Math.sin(y * 62 + a * 3); },
  }), { c: '#0b0d13', r: 0.55, m: 0.6 }, sk.torso);
  const jr = [{ y: 1.125, rx: 0.176, zf: 0.124, zb: 0.13 }, { y: 1.165, rx: 0.187, zf: 0.136, zb: 0.14 }, { y: 1.24, rx: 0.194, zf: 0.144, zb: 0.147 }, { y: 1.33, rx: 0.203, zf: 0.15, zb: 0.153 }, { y: 1.42, rx: 0.208, zf: 0.146, zb: 0.15 }, { y: 1.485, rx: 0.2, zf: 0.12, zb: 0.136 }, { y: 1.532, rx: 0.15, zf: 0.094, zb: 0.11 }, { y: 1.565, rx: 0.098, zf: 0.08, zb: 0.09 }];
  const jf = folds(0.0062, [1.19, 1.3], 2);
  const open: V2 = [Math.PI / 2 + 0.36, Math.PI * 2 + Math.PI / 2 - 0.36];
  S.add(loft(jr, { seg: 56, sub: 6, arc: open, bump: jf }), jacket, sk.torso);
  S.add(loft(jr.map((q) => ({ ...q, rx: q.rx - 0.009, zf: q.zf - 0.009, zb: q.zb - 0.009 })), { seg: 36, sub: 3, arc: open }), purple, sk.torso);
  // Ribbed hem and zip edges.
  S.add(loft([{ y: 1.095, rx: 0.166, zf: 0.118, zb: 0.122 }, { y: 1.112, rx: 0.176, zf: 0.127, zb: 0.131 }, { y: 1.13, rx: 0.178, zf: 0.129, zb: 0.133 }, { y: 1.142, rx: 0.17, zf: 0.121, zb: 0.126 }], { seg: 90, sub: 3, arc: open, bump: (a) => 0.0022 * Math.sin(a * 46) }), MAT.black, 'chest');
  const edge = (side: 1 | -1, out: number) => jr.slice(0, 6).map((q): V3 => { const a = Math.PI / 2 - side * (0.36 + out); return [Math.cos(a) * (q.rx + 0.005), q.y, Math.sin(a) * (q.zf + 0.005)]; });
  S.add(tube(edge(-1, 0.012), [0.0052], { seg: 6 }), MAT.steel, 'chest');
  S.add(tube(edge(1, 0.012), [0.0052], { seg: 6 }), MAT.steel, 'chest');
  // Cyan circuit seam down one side of the chest, magenta answer on the other.
  const C: Wrap = { y: 1.31, R: 0.204, kz: 0.745 };
  S.right(rib([[0.094, 0.115], [0.094, 0.03], [0.086, 0.018], [0.086, -0.12], [0.1, -0.135], [0.135, -0.135]], 0.0046, C, 0.006), cy, 'chest');
  S.right(rib([[0.106, 0.105], [0.106, 0.04]], 0.0026, C, 0.006), cy, 'chest');
  S.add(rib([[0.09, -0.02], [0.09, -0.1], [0.11, -0.13], [0.16, -0.13]], 0.0034, C, 0.006), mg, 'chest');
  emblem(S, { ...C, y: 1.405, yaw: 41, kz: 0.72, R: 0.21 }, 0.056, mg, 'chest');
  emblem(S, { ...C, y: 1.405, yaw: 41, kz: 0.72, R: 0.21 }, 0.056, cy, 'chest', true);
  S.pair(plate(cut(0.085, 0.052, 0.012), 0.007, { ...C, y: 1.265, yaw: 45 }, 0.001), jacket, 'chest');
  S.pair(rib([[-0.04, 0.017], [0.04, 0.017]], 0.0028, { ...C, y: 1.265, yaw: 45 }, 0.0095), MAT.steel, 'chest');
  S.add(rib([[-0.05, 0], [-0.02, -0.02], [0.05, -0.02]], 0.006, { ...C, y: 1.165, yaw: 62, R: 0.19 }, 0.007), mg, 'chest');
  // Back emblem.
  emblem(S, { y: 1.37, R: 0.205, kz: 0.76, yaw: 180 }, 0.15, cy, 'chest');
  // Standing collar flowing into a dropped hood.
  const col = (d: number) => loft([{ y: 1.505, rx: 0.135, zf: 0.108, zb: 0.12 }, { y: 1.545, rx: 0.108, zf: 0.1, zb: 0.108 }, { y: 1.59, rx: 0.1, zf: 0.102, zb: 0.106 }, { y: 1.632, rx: 0.109, zf: 0.114, zb: 0.118 }].map((q) => ({ ...q, rx: q.rx - d, zf: q.zf - d, zb: q.zb - d, z: -0.004 })), { seg: 44, sub: 5, arc: [Math.PI / 2 + 0.5, Math.PI * 2.5 - 0.5], bump: folds(0.003, [1.57], 5) });
  S.add(col(0), jacket, 'chest');
  S.add(col(0.007), purple, 'chest');
  S.add(sheet(30, 16, (u, v) => { const a = (u - 0.5) * 2.5; const w = 0.125 + 0.05 * Math.sin(v * Math.PI); const t = v * Math.PI * 0.92; return [Math.sin(a) * w, 1.605 - v * 0.2, -Math.cos(a) * (0.092 + 0.06 * Math.sin(t)) - 0.016 + 0.005 * Math.sin(u * 22 + v * 9)]; }), jacket, 'chest');
  for (const s of [1, -1]) S.add(tube([[s * 0.062, 1.53, 0.104], [s * 0.07, 1.47, 0.142], [s * 0.066, 1.4, 0.156]], [0.0035], { seg: 6 }), MAT.black, 'chest');

  /* arms: pushed-up sleeves over bare forearms and gauntlets */
  S.pair(arm(f, 0.98, 0.5, 0), MAT.skin, sk.arm);
  S.pair(arm(f, 1.3, 1.1, 0.34, { bump: folds(0.0075, [1.28, 1.17, 1.4], 1), sub: 8, seg: 40 }), jacket, sk.arm);
  S.pair(loft([{ y: 1.142, rx: 0.052, zf: 0.054 }, { y: 1.13, rx: 0.06, zf: 0.063 }, { y: 1.112, rx: 0.06, zf: 0.063 }, { y: 1.1, rx: 0.051, zf: 0.053 }].map((q) => ({ ...q, x: 0.262 })), { seg: 40, sub: 2, bump: (a) => 0.0018 * Math.sin(a * 22) }), MAT.black, 'foreL');
  S.add(rib([[-0.05, 0], [0.05, 0]], 0.0045, onArm(f, 1.34, 0.074, 90), 0.006), mg, 'armL');
  S.pair(plate(shield(0.075, 0.095), 0.008, onArm(f, 1.42, 0.084, 84), 0.0), MAT.plate, 'armL');
  emblem(S, onArm(f, 1.424, 0.084, 84, { z: 0 }), 0.046, mg, 'armL');
  emblem(S, onArm(f, 1.424, 0.084, 84, { z: 0 }), 0.046, cy, 'armL', true);
  const bracer = (y: number, R: number, yaw = 90) => onArm(f, y, R, yaw, { taper: 0.09 });
  S.pair(loft([{ y: 1.085, rx: 0.049, zf: 0.05 }, { y: 1.07, rx: 0.053, zf: 0.054 }, { y: 1.0, rx: 0.046, zf: 0.047 }, { y: 0.965, rx: 0.043, zf: 0.044 }, { y: 0.955, rx: 0.036, zf: 0.037 }].map((q) => ({ ...q, x: THREE.MathUtils.mapLinear(q.y, f.elY, f.wrY, f.elX, f.wrX), e: 2.5 })), { seg: 26, sub: 3 }), MAT.black, 'foreL');
  S.pair(plate(hex(0.075, 0.088, 0.062, 0.1, 0.015), 0.014, bracer(1.02, 0.05), 0), MAT.plate, 'foreL');
  S.pair(plate(hex(0.05, 0.058, 0.04, 0.06, 0.01), 0.008, bracer(1.02, 0.05), 0.012), MAT.gun, 'foreL');
  S.pair(rib(inset(hex(0.075, 0.088, 0.062, 0.1, 0.015), 0.86), 0.0036, bracer(1.02, 0.05), 0.0148, true), cy, 'foreL');
  S.pair(rib([[-0.014, 0.014], [0.014, 0.014], [0.014, -0.014], [-0.014, -0.014]], 0.0026, bracer(1.02, 0.05), 0.0215, true), cy, 'foreL');
  S.pair(loft([{ y: 1.092, rx: 0.056, zf: 0.057, x: 0.263 }, { y: 1.08, rx: 0.057, zf: 0.058, x: 0.264 }], { seg: 24, sub: 1 }), cy, 'foreL');
  hand(S, f, MAT.black, 1.04, 0.62, MAT.black, MAT.gun);

  /* belts and pouches */
  belt(S, 1.055, 0.158, 0.116, 0.118, MAT.black, MAT.steel, 0.044);
  S.add(at(loft([{ y: -0.018, rx: 0.17, zf: 0.126, zb: 0.13 }, { y: 0.018, rx: 0.17, zf: 0.126, zb: 0.13 }], { seg: 40, sub: 1 }), [0, 1.0, 0], [0, 0, 7]), MAT.cloth2, 'pelvis');
  S.right(plate(cut(0.062, 0.085, 0.012), 0.034, { y: 0.985, R: 0.172, kz: 0.8, yaw: 58 }), MAT.cloth2, 'pelvis');
  S.right(rib([[-0.026, 0.02], [0.026, 0.02], [0.026, -0.034]], 0.003, { y: 0.985, R: 0.172, kz: 0.8, yaw: 58 }, 0.036), cy, 'pelvis');
  S.add(plate(cut(0.055, 0.07, 0.01), 0.03, { y: 0.99, R: 0.172, kz: 0.8, yaw: 118 }), MAT.cloth2, 'pelvis');

  /* cargo trousers */
  S.add(loft([{ y: 1.075, rx: 0.148, zf: 0.106, zb: 0.108 }, { y: 1.02, rx: 0.158, zf: 0.112, zb: 0.12 }, { y: 0.95, rx: 0.17, zf: 0.114, zb: 0.13 }, { y: 0.89, rx: 0.155, zf: 0.102, zb: 0.12 }, { y: 0.85, rx: 0.08, zf: 0.07, zb: 0.08 }], { seg: 40, sub: 5, bump: folds(0.004, [0.93], 4) }), MAT.cloth, 'pelvis');
  S.pair(leg(f, { hip: 1.1, thigh: 1.2, knee: 1.3, calf: 1.36, ankle: 1.42, hem: 0.245 }, { bump: folds(0.0105, [0.6, 0.43, 0.31, 0.8], 3), seg: 52, sub: 10 }), MAT.cloth, sk.leg);
  S.pair(loft([{ y: 0.262, rx: 0.062, zf: 0.066 }, { y: 0.248, rx: 0.073, zf: 0.077 }, { y: 0.228, rx: 0.071, zf: 0.075 }, { y: 0.214, rx: 0.052, zf: 0.055 }].map((q) => ({ ...q, x: 0.121, z: -0.012 })), { seg: 30, sub: 3, bump: folds(0.004, [0.24], 7) }), MAT.black, 'shinL');
  S.pair(loft([{ y: 0.225, rx: 0.045, zf: 0.047, x: 0.121, z: -0.012 }, { y: 0.17, rx: 0.044, zf: 0.046, x: 0.122, z: -0.012 }], { seg: 20, sub: 2 }), MAT.skin, 'shinL');
  // Thigh pockets with light piping.
  for (const [y, R] of [[0.755, 0.112]] as const) {
    const w = onLeg(f, y, R, 82);
    S.pair(plate(cut(0.13, 0.15, 0.022), 0.03, w, -0.002), MAT.cloth2, 'thighL');
    S.pair(plate([[-0.068, 0.078], [0.068, 0.078], [0.068, 0.036], [0.02, 0.022], [-0.068, 0.036]], 0.01, w, 0.026), MAT.armor, 'thighL');
    S.pair(plate(cut(0.022, 0.026, 0.004), 0.007, { ...w, y: y + 0.03 }, 0.034), MAT.gun, 'thighL');
    S.right(rib([[-0.054, 0.02], [-0.054, -0.05], [-0.04, -0.064], [0.03, -0.064]], 0.0042, w, 0.031), cy, 'thighL');
    S.add(rib([[-0.054, -0.02], [-0.054, -0.05], [-0.04, -0.064], [0.0, -0.064]], 0.003, w, 0.031), mg, 'thighL');
  }
  const band = (y: number, rk: number) => loft([{ y: y - 0.012, rx: rk, zf: rk * 1.08, zb: rk * 1.03, x: onLeg(f, y, 0, 0).x }, { y: y + 0.012, rx: rk + 0.002, zf: rk * 1.1, zb: rk * 1.05, x: onLeg(f, y, 0, 0).x }], { seg: 30, sub: 1 });
  S.pair(band(0.665, 0.106), MAT.black, 'thighL');
  S.pair(band(0.86, 0.113), MAT.black, 'thighL');
  // Hanging straps.
  const strap = (pts: V3[]) => tube(pts, [[0.0125, 0.0026]], { seg: 6, sub: 5, up: [0.4, 0, 1] });
  S.right(strap([[0.13, 1.0, 0.1], [0.165, 0.9, 0.125], [0.2, 0.8, 0.12], [0.205, 0.7, 0.1]]), MAT.black, 'thighL');
  S.right(strap([[0.19, 0.67, -0.03], [0.235, 0.6, -0.05], [0.235, 0.52, -0.085], [0.27, 0.45, -0.1]]), MAT.black, 'thighL');
  S.add(strap([[0.15, 1.0, 0.08], [0.2, 0.93, 0.09], [0.215, 0.85, 0.06], [0.205, 0.78, 0.0]]), MAT.black, 'thighL');
  // Knee and shin armour: magenta on the lead leg, bare steel on the other.
  const knee = onLeg(f, 0.535, 0.098, 8);
  const kp: V2[] = [[-0.042, 0.07], [0.042, 0.07], [0.058, 0.02], [0.05, -0.045], [0.018, -0.08], [-0.018, -0.08], [-0.05, -0.045], [-0.058, 0.02]];
  S.pair(plate(kp, 0.018, knee, 0), MAT.plate, 'shinL');
  S.pair(plate(inset(kp, 0.66), 0.012, knee, 0.014), MAT.armor, 'shinL');
  S.add(rib(inset(kp, 0.8), 0.0052, knee, 0.0185, true), mg, 'shinL');
  S.add(plate(inset(kp, 0.42), 0.006, knee, 0.025), mg, 'shinL');
  S.right(rib([[-0.04, 0.05], [0, 0.032], [0.04, 0.05]], 0.003, knee, 0.0185), MAT.steel, 'shinL');
  S.right(rib([[-0.022, -0.045], [0, -0.06], [0.022, -0.045]], 0.0035, knee, 0.0265), cy, 'shinL');
  const guard = onLeg(f, 0.37, 0.092, 6);
  S.pair(plate([[-0.036, 0.062], [0.036, 0.062], [0.046, 0.01], [0.026, -0.068], [-0.026, -0.068], [-0.046, 0.01]], 0.015, guard, 0), MAT.plate, 'shinL');
  S.add(rib([[-0.026, 0.04], [-0.026, -0.03], [-0.012, -0.052]], 0.0036, guard, 0.0155), mg, 'shinL');

  // The two shoes swap accents, as on the sheet.
  sneaker(S, f, { upper: MAT.black, sole: MAT.cloth2, glow: cy, trim: mg, k: 1.13, high: 0.2, chunky: 1.35, strap: MAT.gun });
  return S.bake(f, 1.9);
}

/* ================= SHADOW ================= */
export function shadow(): FigureAsset {
  const S = new Sculpt();
  const f = frame({ shX: 0.215, elX: 0.262, wrX: 0.292 });
  const sk = skins(f);
  const V = '#8a1aff';
  const vi = neon(V, 2.4);
  const pk = neon('#b01cff', 2.1);
  const robe: Surf = { c: '#0e0c16', r: 0.55, m: 0.7 };
  const wrap: Surf = { c: '#171222', r: 0.52, m: 0.7 };
  const pl: Surf = { c: '#1a1726', r: 0.35, m: 0.75 };

  /* masked head inside the cowl */
  const Y = HEAD_Y;
  S.add(loft([[-0.12, 0.02, 0.07, 0.01], [-0.08, 0.05, 0.09, 0.05], [-0.03, 0.066, 0.092, 0.08], [0.03, 0.07, 0.09, 0.09], [0.08, 0.06, 0.075, 0.08], [0.115, 0.02, 0.03, 0.03]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb, z: 0.004 })), { seg: 30, sub: 4 }), { c: '#050509', r: 0.45, m: 0.6 }, 'head');
  const H: Wrap = { y: Y - 0.045, z: 0.004, R: 0.07, kz: 1.34 };
  S.add(plate([[-0.03, 0.045], [0, 0.06], [0.03, 0.045], [0.036, 0], [0.018, -0.06], [0, -0.078], [-0.018, -0.06], [-0.036, 0]], 0.016, H, 0.001), pl, 'head');
  S.add(rib([[0, 0.05], [0, -0.06]], 0.0022, H, 0.018), MAT.gun, 'head');
  S.pair(plate([[0.036, 0.034], [0.074, 0.05], [0.07, 0.006], [0.044, -0.034]], 0.009, H, 0.001), pl, 'head');
  S.pair(plate([[0.009, 0.052], [0.026, 0.0565], [0.054, 0.077], [0.045, 0.0545], [0.021, 0.0425]], 0.004, H, 0.0075), neon('#a43cff', 3.5), 'head');
  S.pair(plate([[0.004, 0.064], [0.05, 0.088], [0.052, 0.104], [0.004, 0.084]], 0.013, H, -0.002), pl, 'head');
  hood(S, Y, robe, { c: '#010102', r: 1, m: 0 }, { c: '#2a2140', r: 0.4, m: 0.7 }, 1.08);

  /* torso */
  S.add(loft([{ y: 0.98, rx: 0.156, zf: 0.106, zb: 0.112 }, { y: 1.08, rx: 0.148, zf: 0.108, zb: 0.108 }, { y: 1.2, rx: 0.162, zf: 0.118, zb: 0.12 }, { y: 1.33, rx: 0.186, zf: 0.132, zb: 0.136 }, { y: 1.43, rx: 0.196, zf: 0.13, zb: 0.138 }, { y: 1.5, rx: 0.178, zf: 0.1, zb: 0.12 }, { y: 1.56, rx: 0.08, zf: 0.065, zb: 0.08 }], { seg: 40, sub: 6, bump: folds(0.003, [1.12], 1) }), robe, sk.torso);
  const C: Wrap = { y: 1.36, R: 0.19, kz: 0.72 };
  S.pair(plate([[0.01, 0.06], [0.1, 0.06], [0.128, 0.01], [0.1, -0.055], [0.03, -0.075], [0.01, -0.05]], 0.018, C), pl, 'chest');
  S.pair(rib([[0.022, 0.03], [0.09, 0.03], [0.108, -0.004], [0.086, -0.04]], 0.003, C, 0.0185), vi, 'chest');
  for (let i = 0; i < 4; i++) S.pair(plate([[0.006, 0.02], [0.07 - i * 0.004, 0.028], [0.076 - i * 0.005, 0.0], [0.006, -0.012]], 0.013, { y: 1.265 - i * 0.047, R: 0.165 - i * 0.004, kz: 0.735 }), pl, i < 2 ? 'chest' : sk.torso);
  S.add(plate(shield(0.044, 0.07), 0.02, { ...C, y: 1.385 }, 0.006), MAT.gun, 'chest');
  S.add(plate(shield(0.022, 0.04), 0.006, { ...C, y: 1.387 }, 0.025), vi, 'chest');
  // Crossed harness with buckles.
  const harness = (s: number) => tube([[s * 0.15, 1.49, 0.095], [s * 0.095, 1.39, 0.152], [s * 0.02, 1.27, 0.146], [-s * 0.07, 1.16, 0.12], [-s * 0.13, 1.08, 0.08]], [[0.015, 0.004]], { seg: 6, sub: 5, up: [0, 0, 1] });
  S.add(harness(1), MAT.black, sk.torso).add(harness(-1), MAT.black, sk.torso);
  S.add(rib([[-0.014, -0.014], [-0.014, 0.014], [0.014, 0.014], [0.014, -0.014]], 0.0035, { x: 0.062, y: 1.335, R: 0.19, kz: 0.8, roll: -30 }, 0.02, true), MAT.steel, 'chest');
  scarf(S, f, wrap, 0.222, 1.475);
  // Belts.
  belt(S, 1.065, 0.162, 0.121, 0.122, MAT.black, MAT.steel, 0.052);
  S.add(at(loft([{ y: -0.016, rx: 0.172, zf: 0.13, zb: 0.132 }, { y: 0.016, rx: 0.172, zf: 0.13, zb: 0.132 }], { seg: 36, sub: 1 }), [0, 1.0, 0], [0, 0, -8]), MAT.cloth2, 'pelvis');
  S.add(rib([[-0.02, -0.016], [-0.02, 0.016], [0.02, 0.016], [0.02, -0.016]], 0.004, { y: 0.997, R: 0.172, kz: 0.77, yaw: -14 }, 0.006, true), MAT.steel, 'pelvis');
  for (const [yaw, s] of [[52, 1], [-52, 1]] as const) S.add(plate(cut(0.052 * s, 0.075, 0.01), 0.03, { y: 0.995, R: 0.172, kz: 0.8, yaw }), pl, 'pelvis');
  S.add(rib([[-0.03, 0], [-0.004, -0.02], [0.03, -0.02]], 0.0036, { y: 1.0, R: 0.172, kz: 0.8, yaw: 52 }, 0.032), pk, 'pelvis');

  /* arms */
  S.pair(arm(f, 1.12, 1.1, 0, { bump: folds(0.0045, [1.3, 1.18], 4), sub: 6, seg: 30 }), robe, sk.arm);
  // Blade-edged layered pauldrons.
  for (let i = 0; i < 3; i++) {
    const g = dome(0.108 - i * 0.008, 0.07, 0.112 - i * 0.008, 1.42, 2.2, 14, 5);
    S.pair(at(g, [0.238 + i * 0.022, 1.505 - i * 0.052, 0], [0, 0, -34 - i * 13]), i === 1 ? MAT.gun : pl, 'armL');
  }
  const shoulder = (y: number, R: number): Wrap => ({ x: 0.205, y, R, yaw: 74 });
  S.pair(plate([[-0.07, 0.03], [0.07, 0.05], [0.1, 0.085], [0.075, -0.02], [0, -0.05], [-0.075, -0.02]], 0.013, shoulder(1.485, 0.128), 0.004), pl, 'armL');
  S.pair(rib([[-0.066, -0.012], [0, -0.04], [0.068, -0.012], [0.092, 0.07]], 0.0042, shoulder(1.485, 0.128), 0.0175), pk, 'armL');
  S.pair(plate([[-0.06, 0.03], [0.06, 0.03], [0.07, -0.01], [0, -0.055], [-0.07, -0.01]], 0.012, { x: 0.222, y: 1.4, R: 0.1, yaw: 82 }, 0.002), pl, 'armL');
  S.pair(rib([[-0.055, -0.006], [0, -0.042], [0.055, -0.006]], 0.0036, { x: 0.222, y: 1.4, R: 0.1, yaw: 82 }, 0.0145), vi, 'armL');
  // Finned bracers.
  const b = (yaw: number): Wrap => onArm(f, 1.075, 0.056, yaw, { taper: 0.09 });
  S.pair(plate([[-0.05, 0.085], [0.05, 0.1], [0.062, 0.02], [0.04, -0.09], [-0.04, -0.09], [-0.056, 0.01]], 0.016, b(90)), pl, 'foreL');
  S.pair(plate([[-0.012, 0.12], [0.02, 0.17], [0.024, 0.02], [0.012, -0.06], [-0.014, -0.06]], 0.024, b(120), 0.01), MAT.gun, 'foreL');
  S.pair(rib([[-0.032, 0.06], [-0.036, 0.0], [-0.022, -0.07]], 0.0044, b(90), 0.0165), pk, 'foreL');
  S.pair(rib([[0.012, 0.06], [0.014, -0.05]], 0.003, b(90), 0.0165), vi, 'foreL');
  hand(S, f, MAT.black, 1.03, 0.55, MAT.black, pl);

  /* legs and coat */
  S.add(loft([{ y: 1.06, rx: 0.15, zf: 0.106, zb: 0.11 }, { y: 0.95, rx: 0.164, zf: 0.11, zb: 0.126 }, { y: 0.88, rx: 0.14, zf: 0.1, zb: 0.112 }, { y: 0.85, rx: 0.07, zf: 0.07, zb: 0.07 }], { seg: 36, sub: 5 }), robe, 'pelvis');
  S.pair(leg(f, { thigh: 1.08, knee: 1.08, calf: 1.1, ankle: 1.25, hem: 0.12 }, { bump: folds(0.006, [0.6, 0.4, 0.24], 6), sub: 6, seg: 32 }), robe, sk.leg);
  S.pair(plate(hex(0.1, 0.12, 0.07, 0.2, 0.03), 0.014, onLeg(f, 0.76, 0.1, 22)), pl, 'thighL');
  S.pair(rib([[-0.034, 0.07], [-0.044, 0.02], [-0.02, -0.08]], 0.0034, onLeg(f, 0.76, 0.1, 22), 0.0145), vi, 'thighL');
  S.pair(plate([[-0.036, 0.05], [0, 0.075], [0.036, 0.05], [0.044, 0], [0, -0.065], [-0.044, 0]], 0.018, onLeg(f, 0.53, 0.08, 4)), MAT.gun, 'shinL');
  S.pair(plate([[-0.036, 0.13], [0.036, 0.13], [0.046, 0.05], [0.026, -0.13], [-0.026, -0.13], [-0.046, 0.05]], 0.015, onLeg(f, 0.33, 0.066, 4)), pl, 'shinL');
  S.pair(rib([[0.02, 0.1], [0.026, 0.04], [0.012, -0.1]], 0.003, onLeg(f, 0.33, 0.066, 4), 0.0155), pk, 'shinL');
  coat(S, f, robe, { hem: 0.13, from: 44, flare: 0.52, tatter: 0.035, seed: 5, lining: { c: '#2a0d45', r: 0.5, m: 0.55 }, edge: neon(V, 1.6) });
  // Front tabard strips.
  S.pair(sheet(8, 16, (u, v) => [0.035 + u * 0.075 + v * 0.02, 1.04 - v * 0.46 - u * 0.05 * v, 0.128 + 0.028 * Math.sin(v * 2.4) + 0.006 * Math.sin(u * 9 + v * 5)]), wrap, sk.tail);
  sneaker(S, f, { upper: MAT.black, sole: MAT.sole, glow: { c: '#241a36', r: 0.4, m: 0.7 }, trim: MAT.gun, k: 1.05, high: 0.24, chunky: 0.8 });
  return S.bake(f, 1.95);
}

/* ================= ZENITH ================= */
export function zenith(): FigureAsset {
  const S = new Sculpt();
  const f = frame({ hipX: 0.092, hipY: 0.985, kneeX: 0.106, kneeY: 0.53, shX: 0.166, shY: 1.485, elX: 0.2, elY: 1.205, wrX: 0.228, wrY: 0.965, waistY: 1.12, neckY: 1.57, ponyY: 1.84, ponyZ: -0.085 });
  const sk = skins(f);
  const MG = '#ff00d4';
  const mg = neon(MG, 2.7);
  const leather: Surf = { c: '#0a0a10', r: 0.24, m: 0.72 };
  const tech: Surf = { c: '#0d0d15', r: 0.5, m: 0.7 };
  const skin: Surf = { c: '#b3745a', r: 0.46, m: 0.02 };
  const Y = HEAD_Y - 0.004;
  head(S, f, { y: Y, skin, soft: 1, lips: '#7d2236', iris: '#4a2030', k: 0.965 });

  /* hair: slick crown, face-framing strands and a long ponytail that fades to magenta */
  scalp(S, Y - 0.002, MAT.hair, 0.985);
  const r = rng(99);
  const J = (v: number) => (r() - 0.5) * v;
  // Slicked back from the hairline into the tie.
  for (let i = 0; i < 25; i++) {
    const e = (i / 24) * 2 - 1;
    const m = Math.abs(e);
    const x = e * 0.066;
    S.add(tube([[x, Y + 0.081 - m * m * 0.05, 0.071 - m * m * 0.044 + J(0.004)], [x * 1.02, Y + 0.108 - m * m * 0.036, 0.046 - m * 0.03], [x * 0.84, Y + 0.1265 - m * m * 0.032, -0.012 - m * 0.016], [x * 0.4, Y + 0.121 - m * 0.012, -0.066], [x * 0.12, Y + 0.108, -0.09]],
      [[0.0022, 0.0018], [0.0062, 0.0032], [0.0068, 0.0036], [0.0052, 0.0034], [0.003, 0.003]], { seg: 6, sub: 4, up: [0, 1, 0.3] }), MAT.hair, 'head');
  }
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) S.add(tube([[s * (0.03 + i * 0.012), Y + 0.092, 0.07], [s * (0.062 + i * 0.006), Y + 0.05, 0.079 - i * 0.012], [s * (0.074 + i * 0.004), Y - 0.02, 0.066 - i * 0.014], [s * (0.07 + i * 0.008), Y - 0.09 - i * 0.02, 0.056 - i * 0.01], [s * 0.058, Y - 0.125 - i * 0.03, 0.054]], [0.005, 0.0055, 0.0045, 0.003, 0.0005], { seg: 6, sub: 4 }), MAT.hair, 'head');
    for (let i = 0; i < 4; i++) S.add(lock(Y, s * (12 + i * 13), 45 - i * 3, 0.07 + i * 0.01, [s * 0.5, -0.72, 0.16], 0.0115, 0.2), MAT.hair, 'head');
  }
  const tie = [0, Y + 0.108, -0.092] as const;
  S.add(at(torus(0.021, 0.0075, 20), [tie[0], tie[1], tie[2]], [62, 0, 0]), mg, 'head');
  const tips = (_x: number, y: number): Surf | null => {
    const t = THREE.MathUtils.smoothstep(1.66 - y, 0, 0.24);
    if (t < 0.02) return null;
    return { c: `#${new THREE.Color('#0b0a12').lerp(new THREE.Color('#ff2fc4'), t * 0.85).getHexString()}`, glow: t * 0.35, r: 0.36, m: 0.4 };
  };
  for (let i = 0; i < 34; i++) {
    const a = r() * 6.28;
    const q = Math.sqrt(r()) * 0.034;
    const dx = Math.cos(a) * q, dz = Math.sin(a) * q;
    const L = 0.8 + r() * 0.32;
    const k = 1.6 + r() * 0.9;
    S.add(tube([[dx * 0.35, tie[1], tie[2] + dz * 0.35], [dx * 0.8 + 0.012, tie[1] + 0.034, tie[2] - 0.055 + dz], [dx * k + 0.03, tie[1] - 0.055 * L, tie[2] - 0.122 + dz * k], [dx * k * 1.2 + 0.05, tie[1] - 0.2 * L, tie[2] - 0.13 + dz * k + J(0.02)], [dx * k * 1.2 + 0.075 + J(0.03), tie[1] - 0.36 * L, tie[2] - 0.115 + dz * k], [dx * k * 0.8 + 0.12 + J(0.05), tie[1] - 0.5 * L, tie[2] - 0.135 + J(0.05)]], [[0.007, 0.006], [0.0165, 0.011], [0.0195, 0.012], [0.0175, 0.011], [0.0115, 0.007], [0.0005, 0.0005]], { seg: 6, sub: 4 }), MAT.hair, sk.pony, { paint: tips });
  }

  /* torso: bare midriff between a cropped top and low belts */
  const bust = (a: number, y: number) => {
    const n = ((a - Math.PI / 2) * 180) / Math.PI;
    const m = Math.abs(n);
    return 0.03 * Math.exp(-(((m - 33) / 19) ** 2) - ((y - 1.352) / 0.043) ** 2);
  };
  const abs = (a: number, y: number) => {
    const n = Math.abs(((a - Math.PI / 2) * 180) / Math.PI);
    const row = Math.sin((y - 1.07) * 88);
    return n < 60 ? -0.0028 * Math.exp(-((n / 5) ** 2)) + 0.0012 * row * Math.exp(-(((n - 16) / 10) ** 2)) - 0.0034 * Math.exp(-(((n - 34) / 7) ** 2)) : 0;
  };
  const body = [{ y: 0.99, rx: 0.156, zf: 0.1, zb: 0.12 }, { y: 1.06, rx: 0.13, zf: 0.092, zb: 0.098 }, { y: 1.13, rx: 0.111, zf: 0.086, zb: 0.082 }, { y: 1.2, rx: 0.113, zf: 0.09, zb: 0.084 }, { y: 1.29, rx: 0.13, zf: 0.1, zb: 0.098 }, { y: 1.37, rx: 0.14, zf: 0.1, zb: 0.106 }, { y: 1.44, rx: 0.146, zf: 0.086, zb: 0.1 }, { y: 1.495, rx: 0.138, zf: 0.062, zb: 0.078 }, { y: 1.522, rx: 0.092, zf: 0.054, zb: 0.07 }, { y: 1.55, rx: 0.06, zf: 0.05, zb: 0.062 }];
  S.add(loft(body, { seg: 60, sub: 8, bump: abs }), skin, sk.torso);
  const topR = [{ y: 1.262, rx: 0.1265, zf: 0.0985, zb: 0.097 }, { y: 1.272, rx: 0.131, zf: 0.103, zb: 0.101 }, { y: 1.31, rx: 0.138, zf: 0.105, zb: 0.106 }, { y: 1.37, rx: 0.1445, zf: 0.1035, zb: 0.11 }, { y: 1.43, rx: 0.1505, zf: 0.0935, zb: 0.107 }, { y: 1.472, rx: 0.1495, zf: 0.0785, zb: 0.0935 }, { y: 1.502, rx: 0.137, zf: 0.0665, zb: 0.0815 }, { y: 1.53, rx: 0.086, zf: 0.0605, zb: 0.075 }, { y: 1.56, rx: 0.0585, zf: 0.0555, zb: 0.062, z: -0.006 }, { y: 1.612, rx: 0.0555, zf: 0.0535, zb: 0.058, z: -0.01 }];
  // Halter cut: the neckline narrows from the armpits to the collar.
  const cutX = (y: number) => THREE.MathUtils.lerp(0.128, 0.044, Math.min(1, Math.max(0, (y - 1.395) / 0.135)) ** 0.8);
  S.add(trim(loft(topR, { seg: 150, sub: 22, bump: bust }), (x, y) => y < 1.395 || y > 1.535 || Math.abs(x) < cutX(y)), leather, sk.torso);
  const hem = (back: boolean): V3[] => [1.392, 1.42, 1.445, 1.47, 1.49, 1.508, 1.524].map((y) => {
    const i = topR.findIndex((q) => q.y > y);
    const [p, q] = [topR[i - 1], topR[i]];
    const t = (y - p.y) / (q.y - p.y);
    const x = cutX(y);
    const depth = THREE.MathUtils.lerp(back ? p.zb : p.zf, back ? q.zb : q.zf, t) * Math.sqrt(Math.max(0.02, 1 - (x / THREE.MathUtils.lerp(p.rx, q.rx, t)) ** 2)) + 0.0015;
    return [x, y, back ? -depth : depth];
  });
  S.pair(tube(hem(false), [0.0026], { seg: 6, sub: 5 }), mg, sk.torso);
  S.pair(tube(hem(true), [0.0032], { seg: 6, sub: 5 }), leather, sk.torso);
  const T = (y: number, yaw = 0): Wrap => ({ y, R: 0.14, kz: 0.76, yaw });
  S.add(loft([{ y: 1.258, rx: 0.1285, zf: 0.1005, zb: 0.099 }, { y: 1.267, rx: 0.1315, zf: 0.1035, zb: 0.102 }, { y: 1.276, rx: 0.131, zf: 0.103, zb: 0.101 }], { seg: 44, sub: 2 }), mg, 'chest');
  S.add(loft([{ y: 1.612, rx: 0.0555, zf: 0.0535, zb: 0.058, z: -0.01 }, { y: 1.619, rx: 0.0562, zf: 0.0542, zb: 0.0588, z: -0.01 }], { seg: 30, sub: 1 }), mg, sk.torso);
  S.add(tube([[0, 1.6, 0.0445], [0, 1.54, 0.0555], [0, 1.475, 0.079], [0, 1.41, 0.1], [0, 1.35, 0.112], [0, 1.28, 0.106]], [0.0028], { seg: 6 }), MAT.gun, sk.torso);
  emblem(S, T(1.425), 0.03, mg, 'chest');

  /* arms */
  S.pair(arm(f, 0.76, 1.1, 0, { sub: 6, seg: 28 }), skin, sk.arm);
  const cuff = (y0: number, y1: number, k: number) => arm({ ...f }, k, y0, y1);
  S.add(loft([{ y: 1.352, rx: 0.049, zf: 0.05 }, { y: 1.35, rx: 0.0515, zf: 0.053 }, { y: 1.325, rx: 0.0505, zf: 0.052 }, { y: 1.323, rx: 0.047, zf: 0.049 }].map((q) => ({ ...q, x: 0.187 })), { seg: 26, sub: 1 }), leather, 'armL', { mirror: true });
  S.pair(plate(cut(0.03, 0.022, 0.005), 0.006, { x: 0.187, y: 1.338, R: 0.052, yaw: 72 }), mg, 'armL');
  S.right(loft([{ y: 1.302, rx: 0.046, zf: 0.048 }, { y: 1.3, rx: 0.049, zf: 0.051 }, { y: 1.285, rx: 0.048, zf: 0.05 }, { y: 1.283, rx: 0.045, zf: 0.047 }].map((q) => ({ ...q, x: 0.19 })), { seg: 26, sub: 1 }), leather, 'armL');
  S.pair(cuff(0.34, 0, 0.92), tech, sk.arm);
  const w = (y: number, yaw = 90): Wrap => onArm(f, y, 0.041, yaw, { taper: 0.06 });
  S.pair(plate([[-0.032, 0.06], [0.032, 0.066], [0.038, 0.01], [0.024, -0.06], [-0.024, -0.06], [-0.036, 0.006]], 0.012, w(1.055)), MAT.plate, 'foreL');
  S.pair(plate(cut(0.032, 0.05, 0.007), 0.006, w(1.06), 0.011), MAT.black, 'foreL');
  S.pair(rib([[-0.009, 0.017], [0.009, 0.017], [0.009, -0.017], [-0.009, -0.017]], 0.0022, w(1.06), 0.0175, true), mg, 'foreL');
  S.pair(rib([[-0.024, 0.045], [-0.028, 0.004], [-0.017, -0.05]], 0.0026, w(1.055), 0.0125), mg, 'foreL');
  for (const y of [1.118, 0.985]) S.pair(loft([{ y: y - 0.006, rx: 0.0415 - (1.12 - y) * 0.06, zf: 0.0435 - (1.12 - y) * 0.06 }, { y: y + 0.006, rx: 0.042 - (1.12 - y) * 0.06, zf: 0.044 - (1.12 - y) * 0.06 }].map((q) => ({ ...q, x: onArm(f, y, 0, 0).x })), { seg: 22, sub: 1 }), MAT.black, 'foreL');
  hand(S, f, tech, 0.84, 0.42, skin);

  /* hips, belts, holsters */
  const hipBump = (a: number, y: number) => 0.012 * Math.exp(-(((Math.abs(((a * 180) / Math.PI + 90 + 540) % 360 - 180) - 30) / 24) ** 2) - ((y - 0.95) / 0.06) ** 2) + folds(0.002, [0.93], 2)(a, y);
  S.add(loft([{ y: 1.052, rx: 0.136, zf: 0.097, zb: 0.104 }, { y: 1.0, rx: 0.157, zf: 0.105, zb: 0.12 }, { y: 0.94, rx: 0.17, zf: 0.108, zb: 0.128 }, { y: 0.89, rx: 0.15, zf: 0.098, zb: 0.112 }, { y: 0.865, rx: 0.08, zf: 0.07, zb: 0.08 }], { seg: 44, sub: 6, bump: hipBump }), tech, 'pelvis');
  belt(S, 1.047, 0.142, 0.103, 0.111, leather, MAT.steel, 0.034);
  S.add(at(loft([{ y: -0.014, rx: 0.165, zf: 0.117, zb: 0.13 }, { y: 0.014, rx: 0.163, zf: 0.115, zb: 0.128 }], { seg: 40, sub: 1 }), [0, 0.995, 0], [0, 0, -9]), leather, 'pelvis');
  S.add(plate(cut(0.05, 0.066, 0.009), 0.026, { y: 0.975, R: 0.164, kz: 0.78, yaw: 62 }), tech, 'pelvis');
  S.pair(leg(f, { hip: 1.04, thigh: 1.02, knee: 1.0, calf: 1.0, ankle: 1.1, hem: 0.3 }, { bump: folds(0.0045, [0.6, 0.46, 0.36], 8), sub: 7, seg: 34 }), tech, sk.leg);
  // Outer-seam light and strapped holsters.
  const seam = (yaw: number) => [0.9, 0.82, 0.72, 0.62].map((y): V3 => { const R = 0.078 + (y - 0.62) * 0.09; const p = onLeg(f, y, R, yaw); const a = (yaw * Math.PI) / 180; return [(p.x ?? 0) + Math.sin(a) * R, y, Math.cos(a) * R * 1.06]; });
  S.pair(tube(seam(48), [0.0032], { seg: 6 }), mg, 'thighL');
  const hol = onLeg(f, 0.79, 0.096, 98);
  S.pair(plate([[-0.036, 0.075], [0.036, 0.075], [0.034, -0.01], [0.018, -0.085], [-0.022, -0.085], [-0.038, 0.0]], 0.024, hol, 0.001), leather, 'thighL');
  S.pair(rib([[-0.024, 0.05], [0.022, 0.05], [0.02, -0.012], [0.008, -0.062]], 0.003, hol, 0.0255), mg, 'thighL');
  S.pair(tube([[0.185, 0.875, -0.03], [0.193, 0.905, -0.015], [0.196, 0.915, 0.02]], [[0.012, 0.01], [0.011, 0.009], [0.01, 0.008]], { seg: 6 }), MAT.gun, 'thighL');
  for (const y of [0.845, 0.735]) S.pair(loft([{ y: y - 0.008, rx: 0.0955 - (0.845 - y) * 0.09, zf: 0.105 - (0.845 - y) * 0.09, x: onLeg(f, y, 0, 0).x }, { y: y + 0.008, rx: 0.0965 - (0.845 - y) * 0.09, zf: 0.106 - (0.845 - y) * 0.09, x: onLeg(f, y, 0, 0).x }], { seg: 28, sub: 1 }), leather, 'thighL');
  S.pair(plate([[-0.03, 0.05], [0.03, 0.05], [0.04, 0.0], [0.016, -0.055], [-0.016, -0.055], [-0.04, 0.0]], 0.013, onLeg(f, 0.545, 0.074, 4)), MAT.plate, 'shinL');
  S.pair(rib([[-0.026, 0.004], [0, -0.02], [0.026, 0.004]], 0.0028, onLeg(f, 0.545, 0.074, 4), 0.0135), mg, 'shinL');

  /* one-sided sash, black outside and magenta within */
  const sash = (d: number) => sheet(26, 24, (u, v) => { const a = THREE.MathUtils.lerp(8, -112, u) * (Math.PI / 180); const k = v ** 1.2; const fold = 0.02 * v * Math.sin(u * 17 + v * 2); return [-(Math.cos(a) * (0.166 + 0.13 * k + fold - d)) - 0.03 * k, 1.005 - v * (0.3 + 0.46 * u) + 0.012 * Math.sin(u * 23) * v, Math.sin(a) * (0.126 + 0.2 * k + fold - d)]; });
  const tailR = (_x: number, y: number): ['tailR' | 'pelvis', number, 'tailR2' | 'tailR'] => (y > 0.7 ? ['pelvis', THREE.MathUtils.smoothstep(y, 0.84, 1.0), 'tailR'] : ['tailR', THREE.MathUtils.smoothstep(y, 0.42, 0.66), 'tailR2']);
  S.add(sash(0), { c: '#14101a', r: 0.5, m: 0.65 }, tailR);
  S.add(sash(0.005), { c: '#c00a94', glow: 0.35, r: 0.5, m: 0.4 }, tailR);

  /* slim tactical boots */
  S.pair(leg(f, { knee: 1.02, calf: 1.05, ankle: 1.2, hem: 0.11 }, { sub: 5, seg: 28 }), leather, sk.leg, (_x, y) => (y > 0.4 ? tech : null));
  S.pair(loft([{ y: 0.4, rx: 0.067, zf: 0.06, zb: 0.081 }, { y: 0.388, rx: 0.069, zf: 0.062, zb: 0.083 }].map((q) => ({ ...q, x: 0.111, z: -0.01 })), { seg: 28, sub: 1 }), mg, 'shinL');
  S.pair(plate([[-0.024, 0.1], [0.024, 0.1], [0.032, 0.03], [0.016, -0.1], [-0.016, -0.1], [-0.032, 0.03]], 0.011, onLeg(f, 0.3, 0.054, 3, { taper: 0.05 })), MAT.plate, 'shinL');
  for (const y of [0.35, 0.21]) S.pair(loft([{ y: y - 0.009, rx: y * 0.075 + 0.036, zf: y * 0.05 + 0.044, zb: y * 0.11 + 0.036, x: 0.114, z: -0.011 }, { y: y + 0.009, rx: y * 0.075 + 0.037, zf: y * 0.05 + 0.045, zb: y * 0.11 + 0.037, x: 0.114, z: -0.011 }], { seg: 26, sub: 1 }), MAT.black, 'shinL');
  sneaker(S, f, { upper: leather, sole: MAT.sole, glow: { c: '#1d1622', r: 0.4, m: 0.7 }, trim: mg, k: 0.9, high: 0.17, chunky: 0.75 });
  return S.bake(f, 1.88);
}

/* ================= NEXUS ================= */
export function nexus(): FigureAsset {
  const S = new Sculpt();
  const f = frame({ hipX: 0.1, hipY: 0.985, kneeX: 0.112, kneeY: 0.535, shX: 0.186, shY: 1.49, elX: 0.226, elY: 1.205, wrX: 0.252, wrY: 0.96, waistY: 1.1, neckY: 1.575 });
  const sk = skins(f);
  const P: Surf = { c: '#d8e2ec', r: 0.22, m: 0.28 };
  const P2: Surf = { c: '#a9b6c6', r: 0.26, m: 0.45 };
  const K: Surf = { c: '#10141d', r: 0.36, m: 0.8 };
  const cy = neon(CYAN, 3);
  const Y = HEAD_Y + 0.004;
  // Featureless dome over a dark jaw frame, with a thin light seam.
  S.add(loft([[-0.112, 0.022, 0.06, 0.02], [-0.095, 0.042, 0.082, 0.045], [-0.06, 0.058, 0.093, 0.07], [-0.02, 0.069, 0.098, 0.09], [0.03, 0.0745, 0.0985, 0.102], [0.07, 0.069, 0.087, 0.096], [0.1, 0.05, 0.06, 0.07], [0.117, 0.024, 0.028, 0.032], [0.121, 0.004, 0.004, 0.005]].map(([y, rx, zf, zb]) => ({ y: Y + y, rx, zf, zb, z: 0.004 })), { seg: 48, sub: 7 }), P, 'head', { paint: (x, y, z) => (y < Y - 0.055 && z < 0.045 + Math.abs(x) * 0.2 ? K : null) });
  const H: Wrap = { y: Y, z: 0.004, R: 0.075, kz: 1.31 };
  S.add(rib([[-0.105, 0.012], [-0.07, 0.004], [-0.026, -0.006], [0.026, -0.006], [0.07, 0.004], [0.105, 0.012]], 0.0062, H, 0.0015), cy, 'head');
  S.add(rib([[0, -0.028], [0, -0.082]], 0.0014, { ...H, R: 0.066, kz: 1.42 }, 0.001), P2, 'head');
  S.pair(at(cylinder(0.031, 0.034, 0.016, 26), [0.078, Y + 0.004, -0.008], [0, 0, 90]), P2, 'head');
  S.pair(at(torus(0.021, 0.0036, 28), [0.087, Y + 0.004, -0.008], [0, 90, 0]), cy, 'head');
  // Halo: a broken ring behind the skull.
  S.add(at(torus(0.168, 0.0036, 64, Math.PI * 1.72), [0, Y + 0.052, -0.075], [66, 0, 40]), cy, 'head');
  S.add(at(torus(0.184, 0.0017, 48, Math.PI * 0.7), [0, Y + 0.052, -0.075], [66, 0, 150]), cy, 'head');
  neck(S, f, K, Y, 0.78);
  for (let i = 0; i < 4; i++) S.add(at(torus(0.043, 0.004, 24), [0, 1.585 + i * 0.02, -0.012], [90, 0, 0], [1, 1.05, 1]), i === 1 ? cy : MAT.gun, 'head');

  /* inner frame then shells */
  S.add(loft([{ y: 0.97, rx: 0.12, zf: 0.08, zb: 0.09 }, { y: 1.05, rx: 0.084, zf: 0.068, zb: 0.07 }, { y: 1.14, rx: 0.076, zf: 0.066, zb: 0.066 }, { y: 1.24, rx: 0.105, zf: 0.084, zb: 0.086 }, { y: 1.4, rx: 0.145, zf: 0.1, zb: 0.106 }, { y: 1.5, rx: 0.12, zf: 0.072, zb: 0.086 }, { y: 1.55, rx: 0.05, zf: 0.045, zb: 0.055 }], { seg: 34, sub: 6, bump: (a, y) => 0.0024 * Math.sin(y * 190) * (y > 1.02 && y < 1.2 ? 1 : 0) + 0.002 * Math.sin(a * 8) }), K, sk.torso);
  const chest = (a: number, y: number) => { const m = Math.abs(((a - Math.PI / 2) * 180) / Math.PI); return 0.011 * Math.exp(-(((m - 36) / 24) ** 2) - ((y - 1.4) / 0.045) ** 2) - 0.007 * Math.exp(-((m / 5) ** 2)); };
  S.add(loft([{ y: 1.232, rx: 0.06, zf: 0.066, zb: 0.07 }, { y: 1.25, rx: 0.088, zf: 0.087, zb: 0.088 }, { y: 1.3, rx: 0.119, zf: 0.103, zb: 0.104 }, { y: 1.375, rx: 0.151, zf: 0.111, zb: 0.116 }, { y: 1.44, rx: 0.163, zf: 0.102, zb: 0.112 }, { y: 1.5, rx: 0.138, zf: 0.076, zb: 0.094 }, { y: 1.545, rx: 0.07, zf: 0.056, zb: 0.068 }], { seg: 60, sub: 7, bump: chest }), P, 'chest');
  const C: Wrap = { y: 1.4, R: 0.16, kz: 0.665 };
  S.pair(tube([[0.008, 1.262, 0.0915], [0.045, 1.288, 0.1], [0.09, 1.33, 0.091], [0.128, 1.385, 0.064]], [0.0026], { seg: 6 }), K, 'chest');
  S.add(plate(tri(0.05, 0.042), 0.008, { ...C, y: 1.42 }, -0.002), K, 'chest');
  S.add(rib(inset(tri(0.05, 0.042), 0.62), 0.0028, { ...C, y: 1.42 }, 0.0075, true), cy, 'chest');
  for (let i = 0; i < 3; i++) S.add(plate([[-0.034 + i * 0.004, 0.014], [0.034 - i * 0.004, 0.014], [0.027 - i * 0.004, -0.014], [-0.027 + i * 0.004, -0.014]], 0.011, { y: 1.2 - i * 0.038, R: 0.082 - i * 0.004, kz: 0.86 }, 0.002), i === 1 ? P2 : P, sk.torso);
  S.pair(tube([[0.086, 1.25, 0.03], [0.08, 1.16, 0.034], [0.09, 1.08, 0.03], [0.108, 1.03, 0.028]], [0.009], { seg: 10, sub: 5 }), P2, sk.torso);
  S.add(loft([{ y: 1.06, rx: 0.106, zf: 0.078, zb: 0.084 }, { y: 1.035, rx: 0.132, zf: 0.092, zb: 0.1 }, { y: 0.99, rx: 0.134, zf: 0.097, zb: 0.108 }, { y: 0.94, rx: 0.094, zf: 0.09, zb: 0.1 }, { y: 0.89, rx: 0.044, zf: 0.066, zb: 0.074 }], { seg: 44, sub: 6 }), P, 'pelvis');
  S.add(rib([[-0.05, 0.018], [0, -0.012], [0.05, 0.018]], 0.0022, { y: 1.012, R: 0.134, kz: 0.72 }, 0.002), cy, 'pelvis');
  S.add(plate([[-0.036, 0.1], [0.036, 0.1], [0.052, 0.02], [0.02, -0.1], [-0.02, -0.1], [-0.052, 0.02]], 0.02, { y: 1.38, R: 0.16, kz: 0.78, yaw: 180 }), P2, 'chest');
  for (let i = 0; i < 4; i++) S.add(rib([[-0.014, 0], [0.014, 0]], 0.0035, { y: 1.45 - i * 0.042, R: 0.16, kz: 0.78, yaw: 180 }, 0.0215), cy, 'chest');

  /* joint cores */
  const core = (x: number, y: number, z: number, R: number, yaw: number, bone: 'armL' | 'foreL' | 'thighL' | 'shinL') => {
    const a = (yaw * Math.PI) / 180;
    const put = (g: THREE.BufferGeometry, out: number) => at(g, [x + Math.sin(a) * out, y, z + Math.cos(a) * out], [0, yaw, 0]);
    S.pair(put(at(cylinder(R, R * 1.12, 0.02, 28), [0, 0, 0], [90, 0, 0]), 0), P2, bone);
    S.pair(put(at(cylinder(R * 0.8, R * 0.8, 0.022, 28), [0, 0, 0], [90, 0, 0]), 0.0018), K, bone);
    S.pair(put(torus(R * 0.62, R * 0.1, 30), 0.0125), cy, bone);
    S.pair(put(at(ball(R * 0.3, 14), [0, 0, 0], [0, 0, 0], [1, 1, 0.5]), 0.011), cy, bone);
  };
  S.pair(arm(f, 0.6, 1.0, 0, { sub: 5 }), K, sk.arm);
  S.pair(at(ball(0.062, 20), [0.196, 1.49, 0]), K, 'armL');
  S.pair(at(dome(0.074, 0.074, 0.078, 1.5, 2.1, 30, 12, 0.01), [0.2, 1.488, 0], [0, 0, -52]), P, 'armL');
  core(0.262, 1.482, 0.012, 0.03, 82, 'armL');
  const shell = (rows: [number, number, number][], leg = false) => loft(rows.map(([y, rx, rz]) => ({ y, rx, zf: rz, zb: rz, x: (leg ? onLeg(f, y, 0, 0) : onArm(f, y, 0, 0)).x, z: leg && y < f.kneeY ? -0.012 : 0 })), { seg: 30, sub: 6 });
  S.pair(shell([[1.42, 0.026, 0.028], [1.41, 0.043, 0.046], [1.36, 0.046, 0.05], [1.29, 0.04, 0.043], [1.256, 0.035, 0.037], [1.252, 0.022, 0.024]]), P, 'armL');
  S.pair(at(ball(0.036, 16), [f.elX, f.elY, 0]), K, 'foreL');
  core(f.elX + 0.03, f.elY, 0, 0.022, 90, 'foreL');
  S.pair(shell([[1.166, 0.022, 0.024], [1.16, 0.036, 0.038], [1.11, 0.043, 0.047], [1.05, 0.038, 0.042], [0.985, 0.03, 0.033], [0.978, 0.02, 0.022]]), P, 'foreL');
  S.pair(rib([[-0.012, 0.045], [-0.012, -0.03], [0.004, -0.05]], 0.0028, onArm(f, 1.075, 0.042, 80), 0.0025), cy, 'foreL');
  hand(S, f, K, 0.93, 0.35, P2, P);
  S.pair(plate(cut(0.05, 0.05, 0.012), 0.007, { x: f.wrX - 0.03, y: f.wrY - 0.05, R: 0.055, yaw: 90 }), P, 'handL');

  S.pair(leg(f, { hip: 0.72, thigh: 0.7, knee: 0.7, calf: 0.66, ankle: 0.8, hem: 0.1 }, { sub: 5 }), K, sk.leg);
  S.pair(at(ball(0.066, 20), [0.108, 0.975, 0]), K, 'thighL');
  core(0.163, 0.975, 0.012, 0.037, 82, 'thighL');
  S.pair(shell([[0.94, 0.03, 0.034], [0.928, 0.06, 0.066], [0.895, 0.077, 0.084], [0.84, 0.082, 0.092], [0.75, 0.074, 0.085], [0.66, 0.06, 0.068], [0.615, 0.05, 0.056], [0.6, 0.03, 0.034]], true), P, 'thighL');
  S.pair(tube([[0.115, 0.9, 0.085], [0.142, 0.8, 0.083], [0.148, 0.7, 0.066], [0.142, 0.63, 0.05]], [0.0022], { seg: 6 }), K, 'thighL');
  S.pair(tube([[0.1, 0.9, -0.084], [0.108, 0.78, -0.09], [0.112, 0.64, -0.066]], [0.003], { seg: 6 }), cy, 'thighL');
  S.pair(at(ball(0.05, 18), [f.kneeX, f.kneeY, 0]), K, 'shinL');
  S.pair(plate([[-0.022, 0.042], [0.022, 0.042], [0.036, 0.008], [0.024, -0.036], [-0.024, -0.036], [-0.036, 0.008]], 0.012, onLeg(f, f.kneeY + 0.004, 0.052, 0)), P, 'shinL');
  core(f.kneeX + 0.043, f.kneeY, 0, 0.029, 88, 'shinL');
  S.pair(shell([[0.482, 0.034, 0.038], [0.474, 0.052, 0.058], [0.41, 0.06, 0.07], [0.33, 0.052, 0.061], [0.22, 0.038, 0.044], [0.16, 0.034, 0.038], [0.152, 0.024, 0.026]], true), P, 'shinL');
  S.pair(plate([[-0.018, 0.09], [0.018, 0.09], [0.025, 0.02], [0.01, -0.1], [-0.01, -0.1], [-0.025, 0.02]], 0.007, onLeg(f, 0.35, 0.047, 0, { taper: 0.09, z: 0.001 })), P2, 'shinL');
  S.pair(rib([[0, 0.055], [0, -0.055]], 0.0034, onLeg(f, 0.35, 0.047, 0, { taper: 0.09, z: 0.001 }), 0.0085), cy, 'shinL');
  // Two-part feet.
  S.pair(at(ball(0.035, 16), [f.ankleX, 0.108, -0.008]), K, 'footL');
  S.pair(at(loft([{ y: -0.075, rx: 0.02, zb: 0.03, zf: 0.024 }, { y: -0.062, rx: 0.036, zb: 0.052, zf: 0.034, e: 2.4 }, { y: 0.0, rx: 0.04, zb: 0.05, zf: 0.034, e: 2.4 }, { y: 0.07, rx: 0.045, zb: 0.026, zf: 0.034, e: 2.4 }, { y: 0.14, rx: 0.042, zb: 0.006, zf: 0.034, e: 2.4 }, { y: 0.178, rx: 0.02, zb: -0.01, zf: 0.032 }], { seg: 28, sub: 5 }), [f.ankleX, 0.038, 0], [90, 0, 0]), P, 'footL');
  S.pair(at(loft([{ y: -0.076, rx: 0.036, zf: 0.007, e: 3 }, { y: 0.02, rx: 0.042, zf: 0.007, e: 3 }, { y: 0.1, rx: 0.047, zf: 0.007, e: 3 }, { y: 0.18, rx: 0.024, zf: 0.007, e: 3 }], { seg: 18, sub: 3 }), [f.ankleX, 0.007, 0], [90, 0, 0]), K, 'footL');
  S.pair(rib([[-0.05, 0], [0.05, 0]], 0.003, { x: f.ankleX - 0.05, y: 0.038, z: 0.02, R: 0.093, yaw: 90 }, 0.001), cy, 'footL');
  return S.bake(f, 1.9, true);
}
