import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { net, SNAPSHOTS, type RemotePlayer } from '../network/multiplayer';
import { useGame } from '../store/gameStore';
import { makeNametag } from './art';
import { burstVoxels, energyBurst } from './fx';
import { figure, SCALE } from './figures';
import { parkour, run, sway } from './figures/poses';
import { Figure } from './figures/sculpt';
import type { MoveState } from './types';

/** Rivals are drawn slightly in the past, so there is normally a packet on each side to blend between. */
const DELAY_MS = 110;
const MAX_EXTRAPOLATE_MS = 160;
const TRAIL = 26;
const UP = new THREE.Vector3(0, 1, 0);
const sample = new Float32Array(5);

/** Interpolates the snapshot ring at time `t` into `sample`. */
function sampleAt(r: RemotePlayer, t: number): boolean {
  if (r.count === 0) return false;
  let newer = r.head;
  let older = r.head;
  for (let i = 0; i < r.count; i++) {
    const idx = (r.head - i + SNAPSHOTS) % SNAPSHOTS;
    older = idx;
    if (r.time[idx] <= t) break;
    newer = idx;
  }
  const a = older * 5;
  const b = newer * 5;
  if (older === r.head && r.count > 1) {
    // Packets are late: carry on along the last known velocity for a moment.
    const prev = ((r.head - 1 + SNAPSHOTS) % SNAPSHOTS) * 5;
    const span = Math.max(20, r.time[r.head] - r.time[prev / 5]);
    const k = Math.min(MAX_EXTRAPOLATE_MS, Math.max(0, t - r.time[r.head])) / span;
    for (let i = 0; i < 5; i++) sample[i] = r.data[a + i];
    const jump = Math.hypot(r.data[a] - r.data[prev], r.data[a + 2] - r.data[prev + 2]);
    if (jump < 6) for (let i = 0; i < 3; i++) sample[i] += (r.data[a + i] - r.data[prev + i]) * k;
    return true;
  }
  const span = r.time[newer] - r.time[older];
  let k = span > 0 ? Math.max(0, Math.min(1, (t - r.time[older]) / span)) : 0;
  if (Math.hypot(r.data[b] - r.data[a], r.data[b + 2] - r.data[a + 2]) > 12) k = k < 0.5 ? 0 : 1; // respawn: do not glide
  for (let i = 0; i < 3; i++) sample[i] = r.data[a + i] + (r.data[b + i] - r.data[a + i]) * k;
  const dy = Math.atan2(Math.sin(r.data[b + 3] - r.data[a + 3]), Math.cos(r.data[b + 3] - r.data[a + 3]));
  sample[3] = r.data[a + 3] + dy * k;
  sample[4] = r.data[a + 4] + (r.data[b + 4] - r.data[a + 4]) * k;
  return true;
}

class Avatar {
  root = new THREE.Group();
  private fig: Figure;
  private tag: THREE.Sprite;
  private trail: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private trailPos = new Float32Array(TRAIL * 2 * 3);
  private aura: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private rgb: THREE.Color;
  private q = new THREE.Quaternion();
  private phase = 0;
  private age = 0;
  private lx = 0; private ly = 0; private lz = 0;
  private speed = 0;
  private last: MoveState = 'run';
  private stateAge = 9;
  private burst = 0;
  private fresh = true;
  private dead = false;
  private shed = 0;

  readonly label: string;

  constructor(r: RemotePlayer) {
    this.label = `${r.name}/${r.char}`;
    this.rgb = new THREE.Color(r.color);
    this.fig = new Figure(figure(r.char, true));
    this.fig.root.scale.setScalar(SCALE[r.char]);
    this.root.add(this.fig.root);
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeNametag(r.name, r.color), transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    this.root.add(this.tag);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.trailPos, 3).setUsage(THREE.DynamicDrawUsage));
    const a = new Float32Array(TRAIL * 2);
    const idx: number[] = [];
    for (let i = 0; i < TRAIL; i++) {
      a[i * 2] = a[i * 2 + 1] = 1 - i / (TRAIL - 1);
      if (i < TRAIL - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('aA', new THREE.BufferAttribute(a, 1));
    g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uC: { value: this.rgb.clone().multiplyScalar(1.6) } },
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ gl_FragColor = vec4(uC * vA * vA, 1.); }',
    }));
    this.trail.frustumCulled = false;
    this.aura = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, wireframe: true }),
    );
    this.root.add(this.aura);
  }

  update(r: RemotePlayer, now: number, dt: number, cam: THREE.Camera, active: boolean) {
    const ok = active && sampleAt(r, now - DELAY_MS);
    if (!ok) { this.root.visible = this.trail.visible = r.visible = false; this.fresh = true; this.dead = false; return; }
    if (!r.alive) {
      if (!this.dead) {
        this.dead = true;
        burstVoxels(this.lx, this.ly, this.lz, 1.8, this.ly, [this.rgb.r * 3, this.rgb.g * 3, this.rgb.b * 3], 50, 0, 0);
        energyBurst(this.lx, this.ly + 1, this.lz, 4, this.rgb.r * 3, this.rgb.g * 3, this.rgb.b * 3, 0.6);
      }
      this.root.visible = this.trail.visible = r.visible = false;
      return;
    }
    this.dead = false;
    const snap = this.fresh || Math.hypot(sample[0] - this.lx, sample[2] - this.lz) > 12;
    const k = snap ? 1 : 1 - Math.exp(-dt * 24);
    const px = this.lx;
    const pz = this.lz;
    this.lx += (sample[0] - this.lx) * k;
    this.ly += (sample[1] - this.ly) * k;
    this.lz += (sample[2] - this.lz) * k;
    if (dt > 0 && !snap) this.speed += (Math.hypot(this.lx - px, this.lz - pz) / dt - this.speed) * Math.min(1, dt * 8);
    this.q.setFromAxisAngle(UP, sample[3] + Math.PI);
    if (snap) this.fig.root.quaternion.copy(this.q); else this.fig.root.quaternion.slerp(this.q, 1 - Math.exp(-dt * 18));

    r.rx = this.lx; r.ry = this.ly; r.rz = this.lz;
    r.visible = true;
    this.root.visible = this.trail.visible = true;
    this.root.position.set(this.lx, this.ly, this.lz);

    this.stateAge += dt;
    if (r.state !== this.last) {
      if (r.state === 'dash' || r.state === 'punch') {
        this.burst = 1;
        energyBurst(this.lx, this.ly + 1, this.lz, r.state === 'dash' ? 3 : 1.9, this.rgb.r * 3, this.rgb.g * 3, this.rgb.b * 3, 0.4);
      }
      this.last = r.state;
      this.stateAge = 0;
    }
    this.pose(r.state, dt);

    this.burst = Math.max(0, this.burst - dt * 2.4);
    this.aura.visible = this.burst > 0;
    if (this.aura.visible) {
      this.aura.position.set(0, 1, 0);
      this.aura.scale.setScalar(0.7 + (1 - this.burst) * 1.7);
      this.aura.rotation.y += dt * 5;
      this.aura.material.color.copy(this.rgb).multiplyScalar(this.burst * 2.2);
    }

    const d = Math.max(4, this.root.position.distanceTo(cam.position));
    const size = Math.min(8, d * 0.2);
    this.tag.position.y = (r.state === 'slide' ? 1.3 : 2.15) + size * 0.14;
    this.tag.scale.set(size, size * 0.219, 1);

    // Ribbon trail: slot 0 tracks the runner, older slots shift back every 30 ms.
    const t = this.trailPos;
    if (snap) {
      for (let i = 0; i < TRAIL; i++) { t[i * 6] = t[i * 6 + 3] = this.lx; t[i * 6 + 1] = t[i * 6 + 4] = this.ly + 1; t[i * 6 + 2] = t[i * 6 + 5] = this.lz; }
    } else {
      this.shed += dt;
      if (this.shed > 0.03) { this.shed = 0; t.copyWithin(6, 0, (TRAIL - 1) * 6); }
    }
    const h = r.state === 'dash' ? 0.75 : 0.3;
    const cy = this.ly + (r.state === 'slide' ? 0.45 : 1.15);
    t[0] = this.lx; t[1] = cy + h; t[2] = this.lz;
    t[3] = this.lx; t[4] = cy - h; t[5] = this.lz;
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.fresh = false;
  }

  private pose(state: MoveState, dt: number) {
    const amt = Math.min(1, this.speed / 9);
    this.phase += dt * (3 + this.speed * 0.72) * (amt > 0.05 ? 1 : 0);
    run(this.fig, this.phase, amt, 0.06 + amt * 0.2);
    parkour(this.fig, state, this.stateAge);
    sway(this.fig, state === 'dash' ? 1 : amt * 0.8, this.age);
    this.age += dt;
  }

  mount(scene: THREE.Object3D) { scene.add(this.root, this.trail); }
  dispose() {
    this.root.removeFromParent();
    this.trail.removeFromParent();
    this.fig.dispose();
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
    this.trail.geometry.dispose();
    this.trail.material.dispose();
    this.aura.geometry.dispose();
    this.aura.material.dispose();
  }
}

export function RemotePlayers() {
  const sys = useMemo(() => ({ root: new THREE.Group(), avatars: new Map<string, Avatar>() }), []);
  useEffect(() => () => {
    for (const a of sys.avatars.values()) a.dispose();
    sys.avatars.clear();
  }, [sys]);
  useFrame(({ camera }, delta) => {
    const now = performance.now();
    const active = useGame.getState().phase !== 'menu';
    for (const [id, a] of sys.avatars) {
      const r = net.remotes.get(id);
      if (r && a.label === `${r.name}/${r.char}`) continue;
      a.dispose();
      sys.avatars.delete(id);
    }
    for (const [id, r] of net.remotes) {
      let a = sys.avatars.get(id);
      if (!a) { a = new Avatar(r); a.mount(sys.root); sys.avatars.set(id, a); }
      a.update(r, now, Math.min(delta, 0.05), camera, active);
    }
  }, -1);
  return <primitive object={sys.root} />;
}
