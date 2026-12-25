import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { makeBillboards } from './art';
import { buildShip, buildTree, glowMaterial } from './models';
import { rt } from './runtime';
import {
  bakeSky, beamMaterial, chevronMaterial, curtainMaterial, edgeMaterial, holoMaterial, mistMaterial, moonMaterial,
  SKY_WRAP, skylineMaterial, skyMaterial, speedLineMaterial, spireMaterial, structureMaterial, uTime, wallMaterial,
} from './shaders';
import type { Chunk } from './types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const dummy = new THREE.Object3D();
const CYAN = new THREE.Color(0, 1.7, 2.1);
const MAGENTA = new THREE.Color(1.75, 0, 0.72);
const AMBER = new THREE.Color(2.3, 1.15, 0.06);
const RED = new THREE.Color(2.4, 0.03, 0.2);
const ACCENTS = [CYAN, MAGENTA, AMBER];
const DECK = new THREE.Color('#39415c');
const TOWER = new THREE.Color('#222a42');
const CRATE = new THREE.Color('#4a536e');

/** Fixed-capacity instanced mesh with a push/commit cycle. */
class Batch {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private data: THREE.InstancedBufferAttribute | null = null;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private cap: number, withData = false) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, CYAN);
    if (withData) {
      this.data = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      geo.setAttribute('aData', this.data);
    }
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color, rx = 0, ry = 0, rz = 0, kind = 0, seed = 0, cx = 0) {
    if (this.n >= this.cap) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(rx, ry, rz);
    dummy.updateMatrix();
    this.mesh.setMatrixAt(this.n, dummy.matrix);
    this.mesh.setColorAt(this.n, c);
    this.data?.setXYZW(this.n, kind, seed, 0, cx);
    this.n++;
  }
  commit() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (this.data) this.data.needsUpdate = true;
  }
}

/** EdgesGeometry outlines for every structure, drawn as a single instanced call. */
class EdgeBatch {
  readonly lines: THREE.LineSegments;
  private geo = new THREE.InstancedBufferGeometry();
  private a: THREE.InstancedBufferAttribute[];
  private n = 0;
  constructor(private cap: number) {
    this.geo.setAttribute('position', new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)).attributes.position);
    this.a = ['iPos', 'iScale', 'iColor'].map((name) => {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      this.geo.setAttribute(name, at);
      return at;
    });
    this.lines = new THREE.LineSegments(this.geo, edgeMaterial());
    this.lines.frustumCulled = false;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, w: number, h: number, d: number, c: THREE.Color, k = 0.5) {
    if (this.n >= this.cap) return;
    this.a[0].setXYZ(this.n, x, y, z);
    this.a[1].setXYZ(this.n, w, h, d);
    this.a[2].setXYZ(this.n, c.r * k, c.g * k, c.b * k);
    this.n++;
  }
  commit() {
    this.geo.instanceCount = this.n;
    for (const at of this.a) at.needsUpdate = true;
  }
}

function buildWorld(gl: THREE.WebGLRenderer) {
  const root = new THREE.Group();
  const unit = () => new THREE.BoxGeometry(1, 1, 1);
  const flat = () => new THREE.PlaneGeometry(1, 1);
  const neon = new THREE.MeshBasicMaterial({ toneMapped: false });

  const structures = new Batch(unit(), structureMaterial(), 420, true);
  const strips = new Batch(unit(), neon, 900);
  const beams = new Batch(unit(), new THREE.MeshBasicMaterial({ toneMapped: false }), 160);
  const curtains = new Batch(flat(), curtainMaterial(), 48);
  const chevrons = new Batch(flat(), chevronMaterial(), 120);
  const walls = new Batch(flat(), wallMaterial(), 32);
  const edges = new EdgeBatch(420);
  const tree = buildTree();
  const trunks = new Batch(tree.trunk, glowMaterial(false, 0.7), 40);
  const leaves = new Batch(tree.leaves, glowMaterial(false, 0.8), 40);
  const art = makeBillboards();
  const holos = art.map((t, i) => new Batch(flat(), holoMaterial(t, i === 1 ? 0.95 : 1.05), 14));
  for (const b of [structures, strips, beams, curtains, chevrons, walls, trunks, leaves, ...holos]) root.add(b.mesh);
  root.add(edges.lines);
  const WHITE = new THREE.Color(1, 1, 1);

  const emit = (c: Chunk) => {
    for (const r of c.roofs) {
      const z = r.zNear - r.length / 2;
      const a = ACCENTS[r.accent];
      const floating = r.body < 5;
      structures.add(r.x, r.top - r.body / 2, z, r.width, r.body, r.length, DECK, 0, 0, 0, floating ? 2 : 0, (c.index * 0.137) % 1, r.x);
      edges.add(r.x, r.top - r.body / 2, z, r.width + 0.03, r.body + 0.03, r.length + 0.03, a, 0.55);
      const hw = r.width / 2;
      for (const s of [-1, 1]) {
        strips.add(r.x + s * (hw - 0.12), r.top + 0.03, z, 0.13, 0.08, r.length - 0.4, AMBER);
        strips.add(r.x + s * (hw + 0.02), r.top - 0.75, z, 0.05, 0.07, r.length * 0.94, a);
        if (!floating) strips.add(r.x + s * (hw + 0.02), r.top - 11, r.zNear - 0.5, 0.06, 20, 0.2, a);
      }
      strips.add(r.x, r.top + 0.02, r.zNear - r.length + 0.1, r.width - 0.3, 0.06, 0.1, CYAN);
      strips.add(r.x, r.top - 0.35, r.zNear + 0.02, r.width * 0.9, 0.09, 0.05, a);
      if (floating) {
        structures.add(r.x, r.top - r.body - 0.7, z, r.width * 0.55, 1.6, r.length * 0.55, TOWER, 0, 0, 0, 2, 0.4, r.x);
        strips.add(r.x, r.top - r.body - 1.55, z, r.width * 0.4, 0.1, r.length * 0.4, CYAN);
      }
      chevrons.add(r.x, r.top + 0.035, r.zNear - r.length + 3.4, 2.6, 2.3, 1, CYAN, -Math.PI / 2);
      if (r.length > 34) chevrons.add(r.x, r.top + 0.035, r.zNear - Math.min(18, r.length * 0.4), 2.6, 2.3, 1, CYAN, -Math.PI / 2);
    }
    for (const b of c.crates) {
      structures.add(b.x, b.y + b.h / 2, b.z, b.w, b.h, b.d, CRATE, 0, 0, 0, 2, 0.6, b.x);
      edges.add(b.x, b.y + b.h / 2, b.z, b.w + 0.02, b.h + 0.02, b.d + 0.02, AMBER, 0.6);
      strips.add(b.x, b.y + b.h - 0.08, b.z + b.d / 2 + 0.01, b.w * 0.92, 0.07, 0.04, AMBER);
      strips.add(b.x, b.y + b.h - 0.08, b.z - b.d / 2 - 0.01, b.w * 0.92, 0.07, 0.04, AMBER);
    }
    for (const l of c.lasers) {
      const col = l.high ? RED : AMBER;
      const hw = l.width / 2;
      for (const s of [-1, 1]) {
        structures.add(l.x + s * (hw - 0.15), l.floor + (l.y1 + 0.25) / 2, l.z, 0.3, l.y1 + 0.25, 0.42, CRATE, 0, 0, 0, 2, 0.2, l.x);
        strips.add(l.x + s * (hw - 0.15), l.floor + l.y1 + 0.28, l.z, 0.32, 0.07, 0.44, col);
      }
      const n = l.high ? 3 : 2;
      for (let i = 0; i < n; i++) beams.add(l.x, l.floor + l.y0 + ((l.y1 - l.y0) * i) / (n - 1), l.z, l.width - 0.5, 0.055, 0.055, col);
      curtains.add(l.x, l.floor + (l.y0 + l.y1) / 2, l.z, l.width - 0.5, l.y1 - l.y0, 1, col);
    }
    for (const p of c.pads) {
      strips.add(p.x - p.w / 2, p.y + 0.06, p.z, 0.1, 0.12, p.d, CYAN);
      strips.add(p.x + p.w / 2, p.y + 0.06, p.z, 0.1, 0.12, p.d, CYAN);
      strips.add(p.x, p.y + 0.06, p.z + p.d / 2, p.w, 0.12, 0.1, CYAN);
      strips.add(p.x, p.y + 0.06, p.z - p.d / 2, p.w, 0.12, 0.1, CYAN);
      for (const o of [-1.5, 0, 1.5]) chevrons.add(p.x + o, p.y + 0.05, p.z, 1.5, 2.5, 1, CYAN, -Math.PI / 2);
    }
    for (const w of c.walls) {
      const len = w.maxZ - w.minZ;
      const h = w.maxY - w.minY;
      // Lean the panel out a few degrees; collision stays on the vertical face at running height.
      walls.add(w.faceX + w.side * 0.02, (w.minY + w.maxY) / 2, (w.minZ + w.maxZ) / 2, len, h, 1, ACCENTS[w.color], 0, -w.side * Math.PI / 2, 0);
      const z = (w.minZ + w.maxZ) / 2;
      for (const e of [w.minZ + 0.4, z, w.maxZ - 0.4]) structures.add(w.faceX + w.side * 0.55, (w.minY + w.maxY) / 2 - 3, e, 0.7, h + 7, 0.7, TOWER, 0, 0, -w.side * 0.08, 2, 0.1);
      strips.add(w.faceX + w.side * 0.12, w.maxY + 0.06, z, 0.12, 0.12, len, ACCENTS[w.color]);
    }
    for (const t of c.towers) {
      const h = 100;
      const a = ACCENTS[t.accent];
      const s = Math.sign(t.x - c.roofs[0].x) || 1;
      const inner = t.x - s * (t.w / 2 + 0.05);
      structures.add(t.x, t.top - h / 2, t.z, t.w, h, t.d, TOWER, 0, 0, 0, 1, t.seed, t.x);
      edges.add(t.x, t.top - h / 2, t.z, t.w + 0.04, h, t.d + 0.04, a, 0.45);
      strips.add(inner, t.top - 9, t.z + t.d * 0.38, 0.12, 16, 0.5, a);
      strips.add(inner, t.top - 0.5, t.z, 0.1, 0.12, t.d * 0.96, t.seed > 0.5 ? AMBER : a);
      if (t.seed > 0.45) strips.add(t.x - s * t.w * 0.25, t.top - 14, t.z + t.d / 2 + 0.06, 0.9, 20, 0.08, MAGENTA);
      if (t.seed < 0.3) {
        structures.add(t.x, t.top + 1.2, t.z, t.w * 0.45, 2.4, t.d * 0.4, CRATE, 0, 0, 0, 2, t.seed, t.x);
        strips.add(t.x, t.top + 5, t.z, 0.08, 6, 0.08, RED);
      }
    }
    for (const t of c.trees) {
      trunks.add(t.x, t.y, t.z, t.s, t.s, t.s, WHITE, 0, 0, 0);
      leaves.add(t.x, t.y, t.z, t.s, t.s, t.s, WHITE, 0, t.rot, 0);
    }
    for (const b of c.billboards) {
      holos[b.art].add(b.x, b.y, b.z, b.w, b.h, 1, WHITE, 0, b.rotY, 0);
      const nx = Math.sin(b.rotY);
      const nz = Math.cos(b.rotY);
      structures.add(b.x - nx * 0.35, b.y, b.z - nz * 0.35, b.w + 0.7, b.h + 0.7, 0.5, TOWER, 0, b.rotY, 0, 2, 0.3);
    }
  };

  const all = [structures, strips, beams, curtains, chevrons, walls, trunks, leaves, edges, ...holos];
  const refresh = () => {
    for (const b of all) b.begin();
    for (const c of rt.level.chunks) emit(c);
    for (const b of all) b.commit();
  };

  /* ---------- backdrop, parented to a group that follows the camera ---------- */
  const back = new THREE.Group();
  root.add(back);
  const skyTarget = bakeSky(gl);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 32, 20), skyMaterial(skyTarget.texture));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  back.add(sky);
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(440, 440), moonMaterial());
  moon.position.set(455, 640, -1600);
  moon.lookAt(0, 0, 0);
  moon.renderOrder = -9;
  back.add(moon);

  // Central megastructure with its light column and halo rings.
  const spire = new THREE.Group();
  spire.position.set(0, -78, -500);
  spire.scale.setScalar(1.12);
  const cols: THREE.BufferGeometry[] = [];
  const col = (x: number, z: number, r0: number, r1: number, h: number) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, 6);
    g.translate(x, h / 2, z);
    cols.push(g);
  };
  col(0, 0, 9, 34, 360); col(-19, 6, 4, 15, 300); col(21, 4, 3.5, 15, 265); col(-37, 0, 4, 14, 215); col(40, -4, 4, 15, 190);
  col(-56, 6, 5, 16, 140); col(60, 0, 6, 17, 125); col(0, 10, 2, 5, 430);
  for (const [y, r] of [[92, 74], [118, 52], [205, 34]] as const) {
    const g = new THREE.CylinderGeometry(r, r * 0.8, 9, 28);
    g.translate(0, y, 0);
    cols.push(g);
  }
  spire.add(new THREE.Mesh(mergeGeometries(cols), spireMaterial()));
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(150, 900), beamMaterial());
  beam.position.set(0, 400, 40);
  spire.add(beam);
  const rings: THREE.Mesh[] = [];
  for (const [y, r, w, c, k] of [[232, 128, 2.2, MAGENTA, 0.75], [226, 112, 1, MAGENTA, 0.5], [164, 70, 1.5, CYAN, 0.6], [104, 78, 1.4, CYAN, 0.7]] as const) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 5, 72), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(k), toneMapped: false, fog: false }));
    m.position.y = y;
    m.rotation.x = Math.PI / 2 - 0.02;
    rings.push(m);
    spire.add(m);
  }
  back.add(spire);

  const N = 420;
  const cityGeo = unit();
  const seeds = new Float32Array(N);
  const city = new THREE.InstancedMesh(cityGeo, skylineMaterial(), N);
  city.frustumCulled = false;
  let s = 99;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N; i++) {
    const side = i % 2 ? 1 : -1;
    const far = rnd();
    const x = side * (74 + far * far * 430);
    const w = 12 + rnd() * 20;
    const h = 50 + rnd() * rnd() * 150;
    dummy.position.set(x, -75 + h / 2, -rnd() * SKY_WRAP);
    dummy.scale.set(w, h, 12 + rnd() * 20);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    city.setMatrixAt(i, dummy.matrix);
    seeds[i] = rnd();
  }
  cityGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  root.add(city);

  const mist: THREE.Mesh[] = [];
  for (const [y, d] of [[-46, 1], [-30, 0.5]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), mistMaterial(d));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = 1;
    mist.push(m);
    root.add(m);
  }

  const SHIPS = 12;
  const ships = new THREE.InstancedMesh(buildShip(), glowMaterial(), SHIPS);
  ships.frustumCulled = false;
  root.add(ships);

  // Speed lines live in camera space.
  const sl = speedLineMaterial();
  const lines = new THREE.InstancedMesh(unit(), sl.mat, 130);
  lines.frustumCulled = false;
  lines.renderOrder = 15;
  for (let i = 0; i < 130; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 2.2 + rnd() * 5;
    dummy.position.set(Math.cos(a) * r * 1.5, Math.sin(a) * r, -rnd() * 40);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lines.setMatrixAt(i, dummy.matrix);
    lines.setColorAt(i, ACCENTS[Math.floor(rnd() * 3)]);
  }
  const lineRoot = new THREE.Group();
  lineRoot.add(lines);
  root.add(lineRoot);

  let version = -1;
  let amt = 0;
  const update = (cam: THREE.PerspectiveCamera, dt: number) => {
    uTime.value += dt;
    const t = uTime.value;
    if (rt.level.version !== version) { version = rt.level.version; refresh(); }
    (beams.mesh.material as THREE.MeshBasicMaterial).color.setScalar(0.85 + 0.2 * Math.sin(t * 41));
    back.position.set(cam.position.x, 0, cam.position.z);
    for (const m of mist) { m.position.x = cam.position.x; m.position.z = cam.position.z; }
    rings[0].rotation.z = t * 0.05;
    rings[0].position.y = 232 + Math.sin(t * 0.4) * 2;
    for (let i = 0; i < SHIPS; i++) {
      const dir = i % 3 === 0 ? 1 : -1;
      const x = (i % 2 ? 1 : -1) * (24 + ((i * 37) % 70));
      const y = 24 + ((i * 23) % 38) + Math.sin(t * 0.5 + i) * 1.2;
      const span = 420;
      const w = (((i * 83 + dir * t * (12 + (i % 4) * 5)) % span) + span) % span;
      dummy.position.set(x, y, cam.position.z + 60 - w);
      dummy.scale.setScalar(0.9 + (i % 3) * 0.45);
      dummy.rotation.set(0, dir < 0 ? 0 : Math.PI, Math.sin(t * 0.6 + i * 2) * 0.12);
      dummy.updateMatrix();
      ships.setMatrixAt(i, dummy.matrix);
    }
    ships.instanceMatrix.needsUpdate = true;
    const p = rt.player;
    const speed = rt.dt > 0 ? Math.hypot(p.vx, p.vy * 0.5, p.vz) : 0;
    const want = Math.max(0, Math.min(1, (speed - 13) / 16));
    amt += (want - amt) * Math.min(1, dt * 6);
    sl.uAmt.value = amt;
    sl.uTravel.value = (sl.uTravel.value + dt * (20 + speed * 2)) % 40;
    lines.visible = amt > 0.02;
    lineRoot.position.copy(cam.position);
    lineRoot.quaternion.copy(cam.quaternion);
  };

  const dispose = () => {
    skyTarget.dispose();
    for (const t of art) t.dispose();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q) => q.dispose());
    });
  };
  return { root, update, dispose };
}

export function WorldRenderer() {
  const gl = useThree((s) => s.gl);
  const world = useMemo(() => buildWorld(gl), [gl]);
  useEffect(() => () => world.dispose(), [world]);
  useFrame(({ camera }, dt) => world.update(camera as THREE.PerspectiveCamera, Math.min(dt, 0.05)), -1);
  return <primitive object={world.root} />;
}
