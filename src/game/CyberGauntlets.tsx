import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { CHARACTERS, type CharacterInfo } from './characters';
import { PUNCH_LEN } from './enemySim';
import { box, build, cyl, glowMaterial, HP, type Part } from './models';
import { rt } from './runtime';

type Finish = CharacterInfo['arms'];
const skin = (f: Finish): 3 | undefined => (f.ceramic ? 3 : undefined);

/** Arm space: wrist at the origin, fingers toward -Z, forearm toward +Z, back of the hand up. */
function forearm(f: Finish): THREE.BufferGeometry {
  const parts: Part[] = [
    { g: cyl(0.05, 0.088, 0.62, 18), p: [0, 0, 0.38], r: [HP, 0, 0], c: f.dark },
    { g: cyl(0.062, 0.062, 0.05, 20), p: [0, 0, 0.03], r: [HP, 0, 0], c: f.edge },
    { g: cyl(0.069, 0.066, 0.045, 20), p: [0, 0, 0.085], r: [HP, 0, 0], c: f.shell, m: skin(f) },
    { g: cyl(0.075, 0.071, 0.045, 20), p: [0, 0, 0.138], r: [HP, 0, 0], c: f.edge },
    { g: new THREE.TorusGeometry(0.0745, 0.0045, 6, 30, 2.3), p: [0, 0, 0.112], r: [0, 0, 0.42], c: f.a, glow: 2.2 },
    // Overlapping armour plates along the top and flanks.
    { g: box(0.135, 0.05, 0.26, 0.3), p: [0, 0.058, 0.31], r: [-0.05, 0, 0], c: f.shell, m: skin(f) },
    { g: box(0.105, 0.03, 0.2, 0.3), p: [0, 0.088, 0.35], r: [-0.06, 0, 0], c: f.edge },
    { g: box(0.16, 0.06, 0.24, 0.3), p: [0, 0.062, 0.56], r: [-0.05, 0, 0], c: f.shell, m: skin(f) },
    { g: box(0.045, 0.1, 0.34, 0.3), p: [0.074, 0.005, 0.38], r: [0, 0.06, -0.15], c: f.shell, m: skin(f) },
    { g: box(0.045, 0.1, 0.34, 0.3), p: [-0.074, 0.005, 0.38], r: [0, -0.06, 0.15], c: f.shell, m: skin(f) },
    { g: box(0.007, 0.018, 0.2), p: [0.1, 0.012, 0.36], r: [0, 0.06, -0.15], c: f.a, glow: 2.2 },
    { g: box(0.007, 0.018, 0.2), p: [-0.1, 0.012, 0.36], r: [0, -0.06, 0.15], c: f.b, glow: 1.8 },
    { g: box(0.012, 0.006, 0.1), p: [0.022, 0.105, 0.34], r: [-0.06, 0, 0], c: f.b, glow: 1.6 },
    { g: box(0.008, 0.006, 0.14), p: [-0.024, 0.105, 0.34], r: [-0.06, 0, 0], c: f.a, glow: 1.8 },
  ];
  for (let i = 0; i < 4; i++) parts.push({ g: box(0.11, 0.008, 0.01), p: [0, 0.093 + i * 0.002, 0.49 + i * 0.035], c: f.dark });
  return build(parts);
}

function palm(f: Finish): THREE.BufferGeometry {
  return build([
    { g: box(0.108, 0.042, 0.112, 0.35), p: [0, 0, -0.066], c: f.dark },
    { g: box(0.098, 0.026, 0.09, 0.35), p: [0, 0.024, -0.06], r: [0.06, 0, 0], c: f.shell, m: skin(f) },
    { g: box(0.05, 0.012, 0.05, 0.3), p: [0, 0.039, -0.052], r: [0.06, 0, 0], c: f.edge },
    { g: box(0.012, 0.006, 0.036), p: [-0.012, 0.046, -0.05], r: [0.06, 0.35, 0], c: f.b, glow: 1.7 },
    { g: box(0.007, 0.006, 0.03), p: [0.006, 0.046, -0.05], r: [0.06, 0.35, 0], c: f.b, glow: 1.7 },
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => ({ g: new THREE.SphereGeometry(0.0145, 12, 8), p: [i * 0.026, 0.022, -0.122] as const, s: [1, 0.8, 1.1] as const, c: f.shell, m: skin(f) })),
    { g: box(0.008, 0.006, 0.05), p: [0.035, 0.04, -0.06], r: [0.06, 0, 0], c: f.b, glow: 1.8 },
    { g: box(0.1, 0.022, 0.026, 0.4), p: [0, 0.018, -0.118], c: f.edge },
    { g: cyl(0.03, 0.026, 0.05, 12), p: [0.046, -0.006, -0.035], r: [HP, 0, 0.5], c: f.shell, m: skin(f) },
  ]);
}

const phalanx = (f: Finish, len: number, r: number, tip: boolean, glow: boolean) => {
  const parts: Part[] = [
    { g: cyl(r * 0.92, r * 1.06, len, 10), p: [0, 0, -len / 2], r: [-HP, 0, 0], c: f.dark },
    { g: cyl(r * 1.12, r * 1.12, r * 2.1, 12), r: [0, 0, HP], c: f.edge },
    { g: box(r * 1.75, r * 0.7, len * 0.74, 0.4), p: [0, r * 0.75, -len * 0.52], c: f.shell, m: skin(f) },
  ];
  if (tip) parts.push({ g: new THREE.SphereGeometry(r * 0.93, 10, 8), p: [0, 0, -len], c: f.dark });
  if (glow) parts.push({ g: box(r * 0.5, r * 0.14, len * 0.5), p: [0, r * 1.13, -len * 0.5], c: f.a, glow: 2.4 });
  return build(parts);
};

interface Finger { joints: THREE.Group[]; spread: number; thumb: boolean }
interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number; curl: number; spread: number; thumb: number }
const pose = (x: number, y: number, z: number, rx: number, ry: number, rz: number, curl: number, spread: number, thumb = curl): Pose =>
  ({ x, y, z, rx, ry, rz, curl, spread, thumb });

class Arm {
  root = new THREE.Group();
  private fingers: Finger[] = [];
  /** Current pose and its spring velocity. */
  cur: Pose;
  private vel = pose(0, 0, 0, 0, 0, 0, 0, 0, 0);
  constructor(mat: THREE.Material, mirror: boolean, start: Pose, f: Finish) {
    this.cur = { ...start };
    const inner = new THREE.Group();
    inner.scale.set(mirror ? -1.22 : 1.22, 1.22, 1.22);
    this.root.add(inner);
    const mesh = (g: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      m.renderOrder = 10;
      return m;
    };
    const fore = mesh(forearm(f));
    fore.scale.set(0.84 * f.bulk, 0.84 * f.bulk, 1);
    inner.add(fore, mesh(palm(f)));
    const seg = [phalanx(f, 0.05, 0.0135, false, true), phalanx(f, 0.036, 0.0122, false, false), phalanx(f, 0.029, 0.0108, true, false)];
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4;
      const joints: THREE.Group[] = [];
      let parent: THREE.Object3D = inner;
      const k = thumb ? 1.08 : [0.98, 1.08, 1.02, 0.86][i];
      for (let s = 0; s < 3; s++) {
        const g = new THREE.Group();
        if (s === 0) g.position.set(thumb ? 0.055 : 0.04 - i * 0.0265, thumb ? -0.008 : 0.003, thumb ? -0.045 : -0.124 + Math.abs(i - 1) * 0.004);
        else g.position.z = -[0.05, 0.036][s - 1] * k;
        const m = mesh(seg[s]);
        m.scale.setScalar(k);
        g.add(m);
        parent.add(g);
        parent = g;
        joints.push(g);
      }
      this.fingers.push({ joints, spread: thumb ? 0 : (1.5 - i) * -0.13, thumb });
    }
  }
  /** Critically damped follow, so every pose change overshoots by nothing but still has weight. */
  follow(t: Pose, stiff: number, dt: number) {
    const c = this.cur;
    const v = this.vel;
    const d = 2 * Math.sqrt(stiff);
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      for (const k of KEYS) {
        v[k] += ((t[k] - c[k]) * stiff - v[k] * d) * h;
        c[k] += v[k] * h;
      }
    }
  }
  apply(ox: number, oy: number, oz: number, rx: number, rz: number, wiggle: number) {
    const c = this.cur;
    this.root.position.set(c.x + ox, c.y + oy, c.z + oz);
    this.root.rotation.set(c.rx + rx, c.ry, c.rz + rz);
    for (let i = 0; i < 5; i++) {
      const f = this.fingers[i];
      const w = Math.sin(wiggle + i * 0.8) * 0.045;
      if (f.thumb) {
        f.joints[0].rotation.set(-0.15 - c.thumb * 0.55, -0.85 + c.thumb * 0.75, 0.5);
        f.joints[1].rotation.set(0, 0.15 + c.thumb * 0.75, 0);
        f.joints[2].rotation.set(0, 0.1 + c.thumb * 0.7, 0);
      } else {
        const b = c.curl;
        f.joints[0].rotation.set(-0.06 - b * 1.42 + w, f.spread * c.spread, 0);
        f.joints[1].rotation.x = -0.14 - b * 1.6 + w;
        f.joints[2].rotation.x = -0.1 - b * 1.1;
      }
    }
  }
}
const KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'curl', 'spread', 'thumb'] as const;

/* Poses, in camera space at a 75 degree field of view. L reaches open-handed, R is a loose fist. */
const L_IDLE = pose(-0.33, -0.2, -0.62, 0.5, -0.62, 0.3, 0.06, 1.5, 0.05);
const R_IDLE = pose(0.4, -0.23, -0.66, 0.42, 0.42, 0.1, 0.95, 0.2, 0.9);
const L_JABGUARD = pose(-0.3, -0.24, -0.5, 0.45, -0.5, -0.3, 0.9, 0.2);
const R_WIND = pose(0.4, -0.22, -0.38, 0.35, 0.35, 0.25, 1, 0);
const R_JAB = pose(0.05, -0.09, -0.98, 0.1, 0.1, 0.1, 1, 0);
const L_WIND = pose(-0.55, -0.12, -0.5, 0.25, -0.9, -0.5, 1, 0);
const L_HOOK = pose(0.06, -0.06, -0.74, 0.1, -1.15, -0.9, 1, 0);
const R_LOW = pose(0.3, -0.5, -0.5, 0.2, 0.3, 0.6, 1, 0);
const R_UPPER = pose(0.07, 0.1, -0.68, 1.15, 0.12, 0.35, 1, 0);
const L_BLOCK = pose(-0.13, -0.14, -0.46, 0.95, -0.75, -0.85, 1, 0);
const R_BLOCK = pose(0.13, -0.17, -0.5, 0.95, 0.75, 0.85, 1, 0);
const L_DASH = pose(-0.42, -0.3, -0.42, 0.05, -0.15, -0.5, 0.35, 0.6);
const R_DASH = pose(0.42, -0.3, -0.42, 0.05, 0.15, 0.5, 0.9, 0.2);
const L_GRAPPLE = pose(-0.1, -0.12, -0.86, 0.12, -0.18, -0.2, 0.02, 1.7, 0);
const L_SLIDE = pose(-0.42, -0.24, -0.52, 0.25, -0.35, -0.55, 0.15, 1.4, 0.1);
const R_SLIDE = pose(0.36, -0.16, -0.62, 0.45, 0.5, 0.35, 0.75, 0.4);
const L_WALL = pose(-0.5, -0.06, -0.6, 0.5, 0.25, 0.75, 0.05, 1.5, 0);
const R_WALL = pose(0.5, -0.06, -0.6, 0.5, -0.25, -0.75, 0.1, 1.5, 0);
const L_AIR = pose(-0.42, -0.16, -0.56, 0.4, -0.45, -0.35, 0.12, 1.5, 0.05);
const R_AIR = pose(0.46, -0.17, -0.56, 0.4, 0.45, 0.35, 0.55, 0.8, 0.4);

export function CyberGauntlets() {
  const character = useGame((s) => s.character);
  const sys = useMemo(() => {
    const root = new THREE.Group();
    const finish = CHARACTERS[character].arms;
    const mat = glowMaterial(true, 0.2);
    const left = new Arm(mat, false, L_IDLE, finish);
    const right = new Arm(mat, true, R_IDLE, finish);
    root.add(left.root, right.root);
    // Key and rim lights that only travel with the arms.
    const key = new THREE.PointLight('#7fd8ff', 1.5, 2.6, 1.6);
    key.position.set(-0.5, 0.55, -0.3);
    const rim = new THREE.PointLight('#ff3fa8', 1.7, 2.6, 1.6);
    rim.position.set(0.7, 0.35, -0.7);
    root.add(key, rim);
    // Hard-light grapple tether.
    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(HP).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3.4, 4.4), toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    cable.visible = false;
    cable.frustumCulled = false;
    return { root, left, right, mat, cable, key, rim, yaw: 0, pitch: 0, sx: 0, sy: 0, air: 0, bob: 0, a: new THREE.Vector3(), b: new THREE.Vector3() };
  }, [character]);
  useEffect(() => () => {
    sys.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    sys.mat.dispose();
    sys.cable.geometry.dispose();
    sys.cable.material.dispose();
  }, [sys]);

  useFrame(({ camera, clock }, delta) => {
    const real = Math.min(delta, 0.05);
    const p = rt.player;
    const phase = useGame.getState().phase;
    const dt = rt.hitStop > 0 ? real * 0.06 : real;
    const len = PUNCH_LEN[p.punchStage];
    const punching = p.punchTime < len + 0.06;
    let l = L_IDLE;
    let r = R_IDLE;
    let stiff = 95;
    if (p.blocking) { l = L_BLOCK; r = R_BLOCK; stiff = 520; }
    else if (punching) {
      const k = p.punchTime / len;
      stiff = 900;
      l = L_JABGUARD;
      if (p.punchStage === 0) r = k < 0.16 ? R_WIND : k < 0.72 ? R_JAB : R_IDLE;
      else if (p.punchStage === 1) { r = R_WIND; l = k < 0.2 ? L_WIND : k < 0.75 ? L_HOOK : L_IDLE; }
      else r = k < 0.24 ? R_LOW : k < 0.8 ? R_UPPER : R_IDLE;
      if (k > 0.75) stiff = 220;
    } else if (p.grappling) { l = L_GRAPPLE; r = R_DASH; stiff = 340; }
    else if (p.dashTime > 0) { l = L_DASH; r = R_DASH; stiff = 420; }
    else if (p.wallSide !== 0) { if (p.wallSide < 0) l = L_WALL; else r = R_WALL; stiff = 150; }
    else if (p.sliding) { l = L_SLIDE; r = R_SLIDE; stiff = 160; }
    else if (!p.grounded && p.airTime > 0.12) { l = L_AIR; r = R_AIR; stiff = 80; }
    sys.left.follow(l, stiff, dt);
    sys.right.follow(r, stiff, dt);

    // Sway lags the view, bob follows the stride, landings push the arms down.
    let dy = p.yaw - sys.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const dp = p.pitch - sys.pitch;
    sys.yaw = p.yaw;
    sys.pitch = p.pitch;
    const ease = 1 - Math.exp(-real * 11);
    sys.sx += (Math.max(-0.07, Math.min(0.07, dy * 1.6)) - sys.sx) * ease;
    sys.sy += (Math.max(-0.05, Math.min(0.05, -dp * 1.6)) - sys.sy) * ease;
    sys.air += (Math.max(-0.07, Math.min(0.07, -p.vy * 0.004)) * (rt.dt > 0 ? 1 : 0) - sys.air) * ease;
    const speed = rt.dt > 0 ? Math.hypot(p.vx, p.vz) : 0;
    sys.bob += speed * rt.dt * 0.62;
    const amp = (p.grounded && !p.sliding) || p.wallSide !== 0 ? Math.min(1, speed / 13) : 0;
    const s = Math.sin(sys.bob);
    const c = Math.abs(Math.cos(sys.bob));
    const t = clock.elapsedTime;
    const breathe = Math.sin(t * 1.5) * 0.006;
    sys.left.apply(sys.sx + s * 0.012 * amp, sys.sy + sys.air + breathe - c * 0.022 * amp + s * 0.03 * amp, s * 0.075 * amp, sys.sy, s * 0.04 * amp, t * 1.3);
    sys.right.apply(sys.sx + s * 0.012 * amp, sys.sy + sys.air + breathe - c * 0.022 * amp - s * 0.03 * amp, -s * 0.075 * amp, sys.sy, s * 0.04 * amp, t * 1.1 + 2);

    // Hide the arms but keep the lights: changing the light count would recompile every shader mid-game.
    const show = phase === 'playing';
    sys.left.root.visible = sys.right.root.visible = show;
    if (phase === 'menu') {
      // Off duty, the two arm lights become the stage key and rim for the character lineup.
      sys.key.position.set(-0.6, 1.5, 0.2); sys.key.intensity = 40; sys.key.distance = 14; sys.key.color.set('#d8ecff');
      sys.rim.position.set(3, 1.9, -7.2); sys.rim.intensity = 26; sys.rim.distance = 14;
    } else {
      sys.key.position.set(-0.5, 0.55, -0.3); sys.key.intensity = 1.5; sys.key.distance = 2.6; sys.key.color.set('#7fd8ff');
      sys.rim.position.set(0.7, 0.35, -0.7); sys.rim.intensity = 1.7; sys.rim.distance = 2.6;
    }
    sys.root.position.copy(camera.position);
    sys.root.quaternion.copy(camera.quaternion);
    // Cancel the FOV kick so the arms keep their size on screen.
    const k = Math.tan((camera as THREE.PerspectiveCamera).fov * Math.PI / 360) / Math.tan(37.5 * Math.PI / 180);
    sys.root.scale.set(k, k, 1);

    sys.cable.visible = p.grappling;
    if (p.grappling) {
      sys.root.updateMatrixWorld(true);
      sys.left.root.getWorldPosition(sys.a);
      sys.b.set(p.gx, p.gy, p.gz);
      sys.cable.position.copy(sys.a);
      sys.cable.lookAt(sys.b);
      sys.cable.scale.set(0.018, 0.018, sys.a.distanceTo(sys.b));
    }
  }, -1);

  return <><primitive object={sys.root} /><primitive object={sys.cable} /></>;
}
