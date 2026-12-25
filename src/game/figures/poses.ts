/** Posing and animation for the shared skeleton. Limbs hang along -Y: negative X swings forward, positive Z lifts the left arm outward. */
import * as THREE from 'three';
import type { CharacterId } from '../characters';
import type { MoveState } from '../types';
import type { Bone, Figure } from './sculpt';

type R3 = readonly [number, number, number];
type PoseMap = Partial<Record<Bone, R3>>;

const D = Math.PI / 180;
const v = new THREE.Vector3();

/** Mirrors shorthand onto both sides, then clears everything not mentioned. */
export function setPose(fig: Figure, pose: PoseMap) {
  for (const b of fig.sk.list) {
    const r = pose[b.name as Bone];
    if (r) b.rotation.set(r[0] * D, r[1] * D, r[2] * D); else b.rotation.set(0, 0, 0);
  }
}

/** Drops the hips so the lower foot rests on the ground whatever the legs are doing. */
export function ground(fig: Figure) {
  const { b, f } = fig.sk;
  b.pelvis.position.y = f.hipY + 0.03;
  fig.mesh.updateMatrixWorld(true);
  fig.mesh.getWorldPosition(v);
  const y0 = v.y;
  const s = fig.mesh.getWorldScale(v).y;
  const l = (b.footL.getWorldPosition(v).y - y0) / s;
  const r = (b.footR.getWorldPosition(v).y - y0) / s;
  b.pelvis.position.y -= Math.min(l, r) - f.ankleY;
}

const q0 = new THREE.Quaternion();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
/** Points a limb bone along a direction given in the figure's own space. */
function aim(fig: Figure, bone: Bone, next: Bone, x: number, y: number, z: number, roll = 0) {
  const b = fig.sk.b[bone];
  from.copy(fig.sk.b[next].position).normalize();
  to.set(x, y, z).normalize();
  fig.mesh.updateMatrixWorld(true);
  // World rotation of the parent relative to the figure.
  b.parent!.getWorldQuaternion(q0);
  fig.mesh.getWorldQuaternion(b.quaternion).invert();
  q0.premultiply(b.quaternion).invert();
  to.applyQuaternion(q0);
  b.quaternion.setFromUnitVectors(from, to);
  if (roll) { q0.setFromAxisAngle(from, roll * D); b.quaternion.multiply(q0); }
}

/** Heroic standing poses from the reference sheet. */
export const STANCE: Record<CharacterId, PoseMap> = {
  runner: {
    pelvis: [0, 7, 0], chest: [2, 4, 0], head: [3, -8, 0],
    armL: [6, 0, 15], foreL: [-24, 0, -7], handL: [0, 0, -5], armR: [4, 0, -17], foreR: [-28, 0, 7], handR: [0, 0, 5],
    thighL: [-5, 16, 13], shinL: [8, 0, -5], footL: [-2, 4, -8], thighR: [3, -18, -14], shinR: [5, 0, 5], footR: [-5, -6, 9],
  },
  shadow: {
    chest: [4, 0, 0], head: [6, 0, 0],
    armL: [8, 0, 17], foreL: [-27, 0, -8], armR: [8, 0, -17], foreR: [-27, 0, 8],
    thighL: [-3, 14, 9], shinL: [5, 0, -3], footL: [-1, 4, -6], thighR: [-1, -14, -9], shinR: [4, 0, 3], footR: [-2, -4, 6],
    tailL: [7, 0, 5], tailR: [7, 0, -9], tailL2: [6, 0, 3], tailR2: [6, 0, -7],
  },
  zenith: {
    pelvis: [0, 10, 3.5], chest: [-2, 5, -5], head: [2, -13, 3],
    armL: [7, 0, 12], foreL: [-17, 0, -5], armR: [10, 0, -15], foreR: [-22, 0, 6],
    thighL: [-1, 12, 2.5], shinL: [3, 0, 0], footL: [-2, 4, -5], thighR: [-9, -16, -15], shinR: [14, 0, 6], footR: [-5, -10, 6],
    tailR: [6, 0, -7], tailR2: [8, 0, -8], pony: [0, 0, -9], pony2: [0, 0, -13],
  },
  vex: {
    chest: [-3, 0, 0], head: [5, 0, 0],
    thighL: [-2, 14, 8], shinL: [4, 0, -3], footL: [-2, 4, -5], thighR: [-2, -14, -8], shinR: [4, 0, 3], footR: [-2, -4, 5],
  },
  nexus: {
    pelvis: [0, -7, -2.5], chest: [-1, -5, 3], head: [2, 10, -2],
    armL: [6, 0, 11], foreL: [-17, 0, -5], armR: [3, 0, -13], foreR: [-20, 0, 6],
    thighL: [-7, 10, 9], shinL: [10, 0, -3], footL: [-3, 6, -5], thighR: [0, -8, -2], shinR: [2, 0, 0], footR: [-2, -2, 4],
  },
};

/** Standing with a slow breath and drifting cloth. */
export function stand(fig: Figure, id: CharacterId, t: number, plant: boolean) {
  setPose(fig, STANCE[id]);
  if (id === 'vex') {
    // Arms folded across the breastplate, left over right.
    aim(fig, 'armL', 'foreL', 0.02, -0.76, 0.64); aim(fig, 'foreL', 'handL', -0.95, 0.16, 0.2, 80);
    aim(fig, 'armR', 'foreR', -0.05, -0.86, 0.5); aim(fig, 'foreR', 'handR', 0.95, 0.03, 0.26, -80);
  }
  if (plant) ground(fig);
  const b = fig.sk.b;
  const s = Math.sin(t * 1.5 + id.length);
  b.chest.rotation.x += s * 0.012;
  b.head.rotation.x -= s * 0.008;
  b.head.rotation.y += Math.sin(t * 0.43 + id.length * 2) * 0.05;
  b.armL.rotation.z += s * 0.01;
  b.armR.rotation.z -= s * 0.01;
  sway(fig, 0, t);
}

/** Cloth and hair lag: `drag` 0..1 streams them backward. */
export function sway(fig: Figure, drag: number, t: number) {
  const b = fig.sk.b;
  const w = Math.sin(t * 2.1) * 0.03 + Math.sin(t * 7.3) * 0.05 * drag;
  const w2 = Math.sin(t * 2.1 - 0.9) * 0.05 + Math.sin(t * 7.3 - 1.1) * 0.12 * drag;
  for (const [a, c, k] of [[b.tailL, b.tailL2, 1], [b.tailR, b.tailR2, -1]] as const) {
    a.rotation.x += drag * 0.75 + w; a.rotation.z += w * 0.6 * k;
    c.rotation.x += drag * 0.4 + w2;
  }
  b.pony.rotation.x += drag * 0.85 + w;
  b.pony2.rotation.x += drag * 0.35 + w2;
}

/** Sprint cycle. `amt` 0..1 blends from a ready stance to a full run. */
export function run(fig: Figure, phase: number, amt: number, lean: number, wide = 0) {
  const { b, f } = fig.sk;
  const s = Math.sin(phase);
  const a = amt;
  const set = (n: Bone, x: number, y = 0, z = 0) => b[n].rotation.set(x, y, z);
  b.pelvis.position.y = f.hipY + 0.03 - 0.035 * a + Math.abs(Math.cos(phase)) * 0.06 * a - 0.012 * (1 - a);
  set('pelvis', lean * 0.45, s * 0.13 * a);
  set('chest', lean * 0.55, -s * 0.24 * a);
  set('head', -lean * 0.75, s * 0.1 * a);
  set('armL', s * 1.0 * a + 0.06, 0, 0.16 + wide);
  set('armR', -s * 1.0 * a + 0.06, 0, -0.16 - wide);
  set('foreL', -0.36 - 1.2 * a, 0, -0.05);
  set('foreR', -0.36 - 1.2 * a, 0, 0.05);
  set('handL', 0); set('handR', 0);
  const knee = (p: number) => (0.22 + Math.max(0, Math.sin(p)) * 1.45) * a + 0.07;
  set('thighL', -s * 0.92 * a - 0.12 * a - 0.05, 0, 0.05 + wide * 0.6);
  set('thighR', s * 0.92 * a - 0.12 * a - 0.05, 0, -0.05 - wide * 0.6);
  set('shinL', knee(phase + 1.15 + Math.PI));
  set('shinR', knee(phase + 1.15));
  set('footL', s * 0.28 * a, 0, -wide * 0.6);
  set('footR', -s * 0.28 * a, 0, wide * 0.6);
  for (const n of ['tailL', 'tailL2', 'tailR', 'tailR2', 'pony', 'pony2'] as const) set(n, 0);
}

/** Overrides on top of `run` for a rival's parkour state. `age` is seconds since the state began. */
export function parkour(fig: Figure, state: MoveState, age: number) {
  const { b, f } = fig.sk;
  if (state === 'slide') {
    b.pelvis.position.y = 0.36;
    b.pelvis.rotation.set(-0.55, 0.25, 0);
    b.chest.rotation.set(-0.12, 0.1, 0);
    b.head.rotation.set(0.5, -0.3, 0);
    b.thighL.rotation.set(-1.02, 0, 0.1); b.shinL.rotation.set(0.12, 0, 0); b.footL.rotation.set(-0.3, 0, 0);
    b.thighR.rotation.set(-1.35, 0, -0.12); b.shinR.rotation.set(1.5, 0, 0);
    b.armL.rotation.set(0.75, 0, 0.75); b.foreL.rotation.set(-0.25, 0, 0);
    b.armR.rotation.set(-0.7, 0, -0.35); b.foreR.rotation.set(-0.9, 0, 0);
  } else if (state === 'dash') {
    b.pelvis.rotation.set(0.62, 0, 0); b.chest.rotation.set(0.22, 0, 0); b.head.rotation.set(-0.7, 0, 0);
    b.armL.rotation.set(0.85, 0, 0.32); b.armR.rotation.set(0.85, 0, -0.32);
    b.foreL.rotation.set(-0.2, 0, 0); b.foreR.rotation.set(-0.2, 0, 0);
    b.thighL.rotation.set(-0.95, 0, 0.05); b.shinL.rotation.set(1.15, 0, 0);
    b.thighR.rotation.set(0.35, 0, -0.05); b.shinR.rotation.set(0.45, 0, 0);
  } else if (state === 'wallrun') {
    b.pelvis.rotation.z = 0.16;
    b.armL.rotation.z = 1.05; b.foreL.rotation.x = -0.35;
    b.armR.rotation.z = -0.8; b.foreR.rotation.x = -0.6;
  } else if (state === 'punch') {
    const k = Math.sin(Math.min(1, age / 0.26) * Math.PI);
    b.chest.rotation.set(0.14, 0.62 * k, 0);
    b.head.rotation.y = -0.45 * k;
    b.armR.rotation.set(-0.5 - 1.05 * k, 0.1, -0.12); b.foreR.rotation.set(-1.7 * (1 - k) - 0.08, 0, 0);
    b.armL.rotation.set(-0.5, 0, 0.2); b.foreL.rotation.set(-1.95, 0, -0.2);
  }
  if (state !== 'slide') b.pelvis.position.y = Math.min(b.pelvis.position.y, f.hipY + 0.09);
}

export type Brute = 'bot' | 'titan' | 'hunter';
/** Enemy combat overlay. mode 1 = wind-up, 2 = strike, 3 = recoil; `k` runs 0..1 through it. */
export function fight(fig: Figure, type: Brute, mode: 0 | 1 | 2 | 3, k: number) {
  const b = fig.sk.b;
  const heavy = type === 'titan';
  if (type === 'hunter') { b.armR.rotation.set(0.1, 0, -0.42); b.foreR.rotation.set(-0.55, 0.35, 0.1); b.handR.rotation.set(0.5, 0, 0); }
  if (mode === 1) {
    b.chest.rotation.set(-0.2 * k, heavy ? 0 : -0.55 * k, 0);
    b.armR.rotation.set(-0.5 - 2.0 * k, 0, -0.3); b.foreR.rotation.set(-1.0, 0, 0); b.handR.rotation.set(-0.3 * k, 0, 0);
    if (heavy) { b.armL.rotation.set(-0.5 - 2.0 * k, 0, 0.3); b.foreL.rotation.set(-1.0, 0, 0); } else { b.armL.rotation.set(-0.9 * k, 0, 0.35); b.foreL.rotation.set(-1.1, 0, 0); }
  } else if (mode === 2) {
    const q = Math.min(1, k * 2.4);
    b.chest.rotation.set(0.42 * q, heavy ? 0 : 0.62 * q, 0);
    b.armR.rotation.set(-2.5 + 1.75 * q, 0, -0.2 + 0.25 * q); b.foreR.rotation.set(-1.0 + 0.85 * q, 0, 0); b.handR.rotation.set(0.35 * q, 0, 0);
    if (heavy) { b.armL.rotation.set(-2.5 + 1.75 * q, 0, 0.2 - 0.25 * q); b.foreL.rotation.set(-1.0 + 0.85 * q, 0, 0); }
  } else if (mode === 3) {
    b.pelvis.rotation.x = -0.14; b.chest.rotation.set(-0.3, 0.1, 0.08); b.head.rotation.set(-0.2, 0.2, 0);
    b.armL.rotation.z += 0.3; b.armR.rotation.z -= 0.3;
  }
}
