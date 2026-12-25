import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TextSprite } from './art';
import { bolts, enemies, MAX_BOLTS, MAX_ENEMIES, STATS, stepEnemies, type Enemy } from './enemySim';
import { bursts, MAX_BURSTS, MAX_TEXTS, MAX_VOXELS, stepVoxels, texts, vox } from './fx';
import { drone, figure, SCALE, type FighterType } from './figures';
import { fight, run, sway } from './figures/poses';
import { characterMaterial, Figure } from './figures/sculpt';
import { rt } from './runtime';

const MAX_DRONES = 24;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

function buildSystem() {
  const root = new THREE.Group();
  const tint = new THREE.Color();
  const make = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
    const mesh = new THREE.InstancedMesh(g, m, n);
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, HIDDEN); mesh.setColorAt(i, tint.setRGB(1, 1, 1)); }
    root.add(mesh);
    return mesh;
  };
  // Fighters are skinned figures, one draw call each, pooled per type and created on first sight.
  const squads = (['bot', 'titan', 'hunter'] as const).map((type) => ({ type, n: 0, pool: [] as Figure[] }));
  const enlist = (type: FighterType, pool: Figure[]) => {
    const f = new Figure(figure(type));
    f.root.scale.setScalar(SCALE[type]);
    pool.push(f);
    root.add(f.root);
    return f;
  };
  // Build the first of each now, so nothing hitches when it walks on stage.
  for (const sq of squads) enlist(sq.type, sq.pool).root.visible = false;
  const uav = drone();
  const droneMat = characterMaterial(false);
  const drones = make(uav.body, droneMat, MAX_DRONES);
  const rotors = make(uav.rotor, droneMat, MAX_DRONES * 4);
  const mounts = uav.mounts.map((m) => new THREE.Matrix4().compose(new THREE.Vector3(m.x, m.y, m.z), new THREE.Quaternion().setFromEuler(new THREE.Euler((m.rx * Math.PI) / 180, 0, (m.rz * Math.PI) / 180)), new THREE.Vector3(1, 1, 1)));
  const spin = new THREE.Matrix4();
  const mtx = new THREE.Matrix4();
  const neon = new THREE.MeshBasicMaterial({ toneMapped: false });
  const boltMesh = make(new THREE.CapsuleGeometry(0.09, 0.8, 4, 8).rotateX(Math.PI / 2), neon, MAX_BOLTS);
  const voxMesh = make(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_VOXELS);
  const burstMesh = make(
    new THREE.TorusGeometry(1, 0.07, 6, 40),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    MAX_BURSTS,
  );
  const labels = Array.from({ length: MAX_TEXTS }, () => { const s = new TextSprite(); root.add(s.sprite); return s; });
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';

  const poseFighter = (sq: (typeof squads)[number], e: Enemy) => {
    const fig = sq.pool[sq.n] ?? enlist(sq.type, sq.pool);
    sq.n++;
    const st = STATS[e.type];
    const heavy = e.type === 'titan';
    fig.root.visible = true;
    fig.root.position.set(e.x, e.y, e.z);
    fig.root.rotation.y = e.yaw;
    run(fig, e.walk * (heavy ? 0.6 : 1), e.mode === 0 ? 0.5 : e.mode === 2 ? 0.9 : 0.1, heavy ? 0.14 : 0.08, sq.type === 'hunter' ? 0.03 : heavy ? 0.12 : 0.1);
    const span = e.mode === 1 ? st.windup : e.mode === 2 ? st.swing : 0.45;
    fight(fig, sq.type, e.mode, Math.max(0, Math.min(1, 1 - e.timer / span)));
    sway(fig, e.mode === 2 ? 0.9 : Math.min(0.6, Math.abs(e.vx) * 0.05 + 0.12), rt.time + e.phase);
    // Wind-up runs hot amber; hits flash white.
    const w = e.mode === 1 ? 1 : 0;
    fig.fx.set(1 + w * 1.1 + e.flash, w * 1.5 + e.flash * 3.4, w * 0.6 + e.flash * 3.4, e.flash * 3.6);
  };

  const draw = (cam: THREE.Camera, dt: number, real: number) => {
    let nd = 0;
    for (const sq of squads) sq.n = 0;
    for (let i = 0; i < MAX_ENEMIES; i++) {
      const e = enemies[i];
      if (!e.active || e.z <= cam.position.z - 190) continue;
      if (e.type !== 'drone') {
        for (const sq of squads) if (sq.type === e.type) poseFighter(sq, e);
        continue;
      }
      if (nd >= MAX_DRONES) continue;
      o.position.set(e.x, e.y, e.z);
      o.rotation.set(0.12, e.yaw, Math.sin(rt.time * 1.7 + e.phase) * 0.18);
      o.scale.setScalar(0.95);
      o.updateMatrix();
      const w = e.mode === 1 ? 1 : 0;
      tint.setRGB(1 + w * 0.8 + e.flash * 3, 1 + w * 3 + e.flash * 3, 1 + e.flash * 3);
      drones.setMatrixAt(nd, o.matrix);
      drones.setColorAt(nd, tint);
      for (let k = 0; k < 4; k++) {
        spin.makeRotationY((rt.time * 34 + k) * (k % 2 ? 1 : -1));
        rotors.setMatrixAt(nd * 4 + k, mtx.multiplyMatrices(o.matrix, mounts[k]).multiply(spin));
      }
      nd++;
    }
    for (const sq of squads) for (let i = sq.n; i < sq.pool.length; i++) sq.pool[i].root.visible = false;
    drones.count = nd;
    rotors.count = nd * 4;
    drones.instanceMatrix.needsUpdate = rotors.instanceMatrix.needsUpdate = true;
    drones.instanceColor!.needsUpdate = true;

    for (let i = 0; i < MAX_BOLTS; i++) {
      const b = bolts[i];
      if (!b.active) { boltMesh.setMatrixAt(i, HIDDEN); continue; }
      o.position.set(b.x, b.y, b.z);
      o.scale.setScalar(1.2);
      o.rotation.set(-Math.atan2(b.vy, Math.hypot(b.vx, b.vz)), Math.atan2(b.vx, b.vz), 0);
      o.updateMatrix();
      boltMesh.setMatrixAt(i, o.matrix);
      if (b.reflected) tint.setRGB(0.3, 4, 5); else tint.setRGB(6, 0.5, 0.9);
      boltMesh.setColorAt(i, tint);
    }
    boltMesh.instanceMatrix.needsUpdate = true;
    boltMesh.instanceColor!.needsUpdate = true;

    stepVoxels(dt);
    for (let i = 0; i < MAX_VOXELS; i++) {
      if (vox.life[i] <= 0) { voxMesh.setMatrixAt(i, HIDDEN); continue; }
      const j = i * 3;
      o.position.set(vox.p[j], vox.p[j + 1], vox.p[j + 2]);
      o.rotation.set(vox.r[j], vox.r[j + 1], 0);
      o.scale.setScalar(vox.size[i] * Math.min(1, vox.life[i] * 1.8));
      o.updateMatrix();
      voxMesh.setMatrixAt(i, o.matrix);
      if (vox.colorsDirty) voxMesh.setColorAt(i, tint.setRGB(vox.c[j], vox.c[j + 1], vox.c[j + 2]));
    }
    voxMesh.instanceMatrix.needsUpdate = true;
    if (vox.colorsDirty) { voxMesh.instanceColor!.needsUpdate = true; vox.colorsDirty = false; }

    for (let i = 0; i < MAX_BURSTS; i++) {
      const b = bursts[i];
      if (b.life <= 0) { burstMesh.setMatrixAt(i, HIDDEN); continue; }
      b.life -= real;
      const k = Math.max(0, b.life / b.max);
      o.position.set(b.x, b.y, b.z);
      o.quaternion.copy(cam.quaternion);
      // Fade rings the camera is about to run through, so they never fill the screen.
      const near = Math.max(0, Math.min(1, (o.position.distanceTo(cam.position) - 2) / 4));
      o.scale.setScalar(b.size * (1.05 - k * k) + 0.05);
      o.updateMatrix();
      burstMesh.setMatrixAt(i, o.matrix);
      burstMesh.setColorAt(i, tint.setRGB(b.r * k * near, b.g * k * near, b.b * k * near));
    }
    burstMesh.instanceMatrix.needsUpdate = true;
    burstMesh.instanceColor!.needsUpdate = true;

    for (let i = 0; i < MAX_TEXTS; i++) {
      const t = texts[i];
      const s = labels[i];
      if (t.dirty) { s.draw(t.text, t.color); t.dirty = false; }
      s.sprite.visible = t.life > 0;
      if (t.life <= 0) continue;
      t.life -= real;
      const age = 0.9 - t.life;
      s.sprite.position.set(t.x, t.y + age * 1.5, t.z);
      const d = Math.max(3, s.sprite.position.distanceTo(cam.position));
      const pop = Math.min(1, age * 9) * (1 + Math.max(0, 0.25 - age) * 1.4);
      s.sprite.scale.set(d * 0.2 * pop, d * 0.06 * pop, 1);
      s.sprite.material.opacity = Math.min(1, t.life * 3);
    }
  };

  // Figure and drone geometry is cached for the whole session; everything else is ours to free.
  const dispose = () => {
    for (const sq of squads) for (const f of sq.pool) f.dispose();
    for (const m of [boltMesh, voxMesh, burstMesh]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
    for (const m of [drones, rotors]) m.dispose();
    droneMat.dispose();
    for (const l of labels) { l.sprite.material.map?.dispose(); l.sprite.material.dispose(); }
  };
  return { root, draw, dispose };
}

export function EnemySystem() {
  const sys = useMemo(buildSystem, []);
  useEffect(() => () => sys.dispose(), [sys]);
  useFrame(({ camera }, delta) => {
    if (rt.dt > 0) stepEnemies(rt.dt);
    sys.draw(camera, rt.dt, Math.min(delta, 0.05));
  }, -2);
  return <primitive object={sys.root} />;
}
