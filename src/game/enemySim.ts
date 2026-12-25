/** Enemies, bolts, the punch/parry combat rules and combo scoring. */
import { audio } from '../audio/synthAudio';
import { useGame } from '../store/gameStore';
import { burstVoxels, energyBurst, popText } from './fx';
import { hurtPlayer } from './playerSim';
import { EV, rt } from './runtime';
import type { EnemyType } from './types';

export const MAX_ENEMIES = 40;
export const MAX_BOLTS = 32;

export interface Enemy {
  active: boolean; id: number; type: EnemyType;
  x: number; y: number; z: number; vx: number; vz: number;
  baseY: number; baseZ: number; minX: number; maxX: number; phase: number; floor: number;
  hp: number; yaw: number; flash: number; walk: number;
  /** patrol -> windup -> attack -> recover */
  mode: 0 | 1 | 2 | 3; timer: number; cd: number; struck: boolean; blinked: boolean;
}

export const enemies: Enemy[] = Array.from({ length: MAX_ENEMIES }, () => ({
  active: false, id: 0, type: 'bot' as EnemyType, x: 0, y: 0, z: 0, vx: 0, vz: 0, baseY: 0, baseZ: 0, minX: 0, maxX: 0,
  phase: 0, floor: 0, hp: 1, yaw: 0, flash: 0, walk: 0, mode: 0 as const, timer: 0, cd: 0, struck: false, blinked: false,
}));

export const bolts = Array.from({ length: MAX_BOLTS }, () => ({
  active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, reflected: false, owner: -1,
}));

interface Stats {
  hp: number; windup: number; lunge: number; swing: number; reach: number; range: number;
  damage: number; recover: number; pace: number; points: number; height: number; debris: number; label: string;
}
export const STATS: Record<EnemyType, Stats> = {
  drone: { hp: 1, windup: 0.5, lunge: 0, swing: 0, reach: 0, range: 44, damage: 12, recover: 1.5, pace: 0, points: 500, height: 0.7, debris: 34, label: 'Enemy Defeated' },
  bot: { hp: 3, windup: 0.34, lunge: 11, swing: 0.32, reach: 2.1, range: 4.5, damage: 18, recover: 0.5, pace: 3.4, points: 500, height: 2, debris: 54, label: 'Enemy Defeated' },
  // Slow and huge: soaks a full combo, hits hard, staggers on a parry.
  titan: { hp: 8, windup: 0.62, lunge: 6.5, swing: 0.4, reach: 3.2, range: 6, damage: 30, recover: 0.9, pace: 2, points: 1500, height: 2.8, debris: 110, label: 'Titan Defeated' },
  // Fast blade: sidesteps once, then closes from further away.
  hunter: { hp: 4, windup: 0.24, lunge: 18, swing: 0.34, reach: 2.2, range: 8, damage: 22, recover: 0.35, pace: 5.5, points: 800, height: 2.1, debris: 60, label: 'Hunter Defeated' },
};

export const PUNCH_LEN = [0.26, 0.3, 0.38];
const PUNCH_DMG = [1, 1, 2];
const RED = [3.2, 0.25, 0.4] as const;
const CYAN = [0.1, 2.4, 3] as const;
export const PARRY_WINDOW = 0.3;

/* ---------- combo + score ---------- */

export function addCombo(n: number) {
  const before = rt.combo;
  rt.comboHits += n;
  rt.combo = Math.min(8, 1 + Math.floor(rt.comboHits / 1.5));
  rt.comboTimer = 6;
  rt.comboMax = Math.max(rt.comboMax, rt.combo);
  if (rt.combo > before && rt.combo >= 3) award(100, `Combo x${rt.combo}`, false);
}

export function award(points: number, label: string, multiply = true) {
  const pts = multiply ? points * rt.combo : points;
  rt.bonus += pts;
  useGame.getState().pushFeed(pts, label);
  return pts;
}

export function stepCombo(dt: number) {
  if (rt.comboTimer <= 0) return;
  const p = rt.player;
  // Tricks hold the timer, so parkour between fights keeps a streak alive.
  if (p.wallSide === 0 && !p.sliding) rt.comboTimer -= dt;
  if (rt.comboTimer <= 0) { rt.combo = 1; rt.comboHits = 0; }
}

/* ---------- lifecycle ---------- */

export function clearEnemies() {
  for (const e of enemies) e.active = false;
  for (const b of bolts) b.active = false;
}

function spawnFresh() {
  const fresh = rt.level.fresh;
  for (const c of fresh) {
    for (const s of c.enemies) {
      const e = enemies.find((q) => !q.active);
      if (!e) break;
      e.active = true;
      e.id = s.id; e.type = s.type;
      e.x = s.x; e.y = e.baseY = s.y; e.z = e.baseZ = s.z;
      e.minX = s.minX; e.maxX = s.maxX; e.phase = s.phase; e.floor = s.floor;
      e.vx = e.vz = 0;
      e.hp = STATS[s.type].hp;
      e.blinked = false;
      e.yaw = 0; e.flash = 0; e.walk = 0; e.mode = 0; e.timer = 0; e.cd = 0.6; e.struck = false;
    }
  }
  fresh.length = 0;
}

export function shatter(e: Enemy, vx: number, vz: number, local: boolean) {
  e.active = false;
  burstVoxels(e.x, e.y, e.z, STATS[e.type].height, e.floor, RED, STATS[e.type].debris, vx, vz);
  energyBurst(e.x, e.y + STATS[e.type].height * 0.5, e.z, e.type === 'titan' ? 5.5 : 3.4, 3, 0.4, 0.8);
  if (local) {
    audio.shatter();
    rt.onKill?.(e.id);
  }
}

/** A rival nearby destroyed this enemy. Out of range it stays, so trailing players still get fights. */
export function remoteKill(id: number) {
  const p = rt.player;
  for (const e of enemies) {
    if (e.active && e.id === id && Math.hypot(e.x - p.x, e.z - p.z) < 60) shatter(e, 0, -4, false);
  }
}

function kill(e: Enemy, label: string, perfect: boolean, vx: number, vz: number) {
  const p = rt.player;
  addCombo(perfect ? 2 : 1);
  const pts = award(STATS[e.type].points, STATS[e.type].label);
  if (perfect) award(250, label);
  popText(e.x, e.y + STATS[e.type].height + 0.2, e.z, `+${pts}`, perfect ? '#00f0ff' : '#ff4fa5');
  p.energy = Math.min(100, p.energy + 28);
  p.health = Math.min(100, p.health + 4);
  shatter(e, vx, vz, true);
}

/* ---------- player combat ---------- */

function stepPunch(dt: number) {
  const p = rt.player;
  const inp = rt.input;
  p.punchTime += dt;
  p.chainTime += dt;
  p.parryTime -= dt;
  p.parryCd -= dt;

  if (inp.parry) {
    inp.parry = false;
    if (p.parryCd <= 0) { p.parryTime = PARRY_WINDOW; p.parryCd = 0.55; p.punchTime = 9; }
  }
  p.blocking = p.parryTime > 0 || inp.parryHeld;

  if (inp.punch) { inp.punch = false; p.punchQueued = true; }
  const busy = p.punchTime < PUNCH_LEN[p.punchStage];
  if (p.punchQueued && !busy && !p.blocking) {
    p.punchQueued = false;
    p.punchStage = p.chainTime < 0.85 ? (p.punchStage + 1) % 3 : 0;
    p.punchTime = 0;
    p.chainTime = 0;
    p.punchHit = false;
    p.ev |= EV.PUNCH;
    rt.kickX += [0.012, -0.02, 0.01][p.punchStage];
    rt.kickY += [0.004, 0, 0.03][p.punchStage];
  }

  // The hit window stays open for most of the swing so fast fly-bys still connect.
  if (p.punchTime > 0.03 && p.punchTime < PUNCH_LEN[p.punchStage] - 0.04 && !p.punchHit) {
    const c = Math.cos(p.pitch);
    const dx = -Math.sin(p.yaw) * c;
    const dy = Math.sin(p.pitch);
    const dz = -Math.cos(p.yaw) * c;
    const ey = p.y + 1.4;
    let best: Enemy | null = null;
    let bestD = 4.3;
    for (const e of enemies) {
      if (!e.active) continue;
      const tx = e.x - p.x;
      const ty = Math.max(-1, Math.min(1, e.y + (e.type === 'drone' ? 0.1 : 1.1) - ey)) * 0.8;
      const tz = e.z - p.z;
      const d = Math.hypot(tx, ty, tz);
      if (d < bestD && (d < 1.3 || (tx * dx + ty * dy + tz * dz) / d > 0.55) && Math.abs(e.y - p.y) < 4) { best = e; bestD = d; }
    }
    if (best) {
      p.punchHit = true;
      const stage = p.punchStage;
      const speed = Math.hypot(p.vx, p.vz);
      best.hp -= PUNCH_DMG[stage] + (speed > 15 ? 2 : 0);
      best.flash = 1;
      best.mode = 3;
      best.timer = 0.45;
      const push = best.type === 'titan' ? 0.25 : 1;
      best.vz = dz * (6 + stage * 4) * push;
      best.vx = (dx * (6 + stage * 4) + [0, 4, 0][stage]) * push;
      audio.hit(stage);
      rt.hitStop = 0.035 + stage * 0.005;
      rt.shake = Math.max(rt.shake, 0.22 + stage * 0.12);
      rt.aberration = Math.max(rt.aberration, 0.45 + stage * 0.15);
      energyBurst(best.x, best.y + (best.type === 'drone' ? 0.2 : 1.3), best.z, 1.6, 0.3, 2.4, 3, 0.22);
      useGame.setState((s) => ({ hitTick: s.hitTick + 1 }));
      if (best.hp <= 0) kill(best, 'Perfect Hit', stage === 2 || speed > 24, dx * 9 + p.vx * 0.4, dz * 9 + p.vz * 0.4);
      else {
        addCombo(0.5);
        // Tough targets stop your charge, so the combo can continue.
        const brake = best.type === 'titan' ? 0.2 : 0.45;
        p.vx *= brake;
        p.vz *= brake;
        p.energy = Math.min(100, p.energy + 8);
        popText(best.x, best.y + STATS[best.type].height, best.z, 'HIT', '#ffffff');
      }
    } else if (rt.onPunch?.(p.x, ey, p.z, dx, dz, 3.6)) {
      p.punchHit = true;
      audio.hit(p.punchStage);
      rt.hitStop = 0.035;
      rt.shake = Math.max(rt.shake, 0.25);
      useGame.setState((s) => ({ hitTick: s.hitTick + 1 }));
    }
  }
}

function parried(x: number, y: number, z: number) {
  const p = rt.player;
  p.parryCd = 0;
  p.energy = Math.min(100, p.energy + 22);
  audio.parry();
  rt.hitStop = 0.045;
  rt.shake = Math.max(rt.shake, 0.2);
  rt.aberration = Math.max(rt.aberration, 0.6);
  energyBurst(x, y, z, 2.2, CYAN[0], CYAN[1], CYAN[2], 0.35);
  popText(x, y + 0.6, z, 'PARRY', '#00f0ff');
  useGame.setState((s) => ({ parryTick: s.parryTick + 1 }));
}

/* ---------- enemies ---------- */

function fireBolt(e: Enemy) {
  const b = bolts.find((q) => !q.active);
  if (!b) return;
  const p = rt.player;
  const speed = 27;
  const dist = Math.hypot(p.x - e.x, p.z - e.z);
  const t = dist / (speed + Math.max(0, -p.vz * Math.sign(p.z - e.z) * 0.8));
  const tx = p.x + p.vx * t * 0.9 - e.x;
  const ty = p.y + 1.1 - e.y;
  const tz = p.z + p.vz * t * 0.9 - e.z;
  const l = Math.hypot(tx, ty, tz) || 1;
  b.active = true;
  b.x = e.x; b.y = e.y; b.z = e.z;
  b.vx = (tx / l) * speed; b.vy = (ty / l) * speed; b.vz = (tz / l) * speed;
  b.life = 3; b.reflected = false; b.owner = e.id;
  audio.shoot(Math.max(0.2, 1 - dist / 50));
}

const faceTo = (e: Enemy, tx: number, tz: number, dt: number) => {
  const want = Math.atan2(tx - e.x, tz - e.z);
  let d = want - e.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  e.yaw += d * Math.min(1, dt * 9);
};

function stepBot(e: Enemy, dt: number) {
  const p = rt.player;
  const ahead = p.z - e.z;
  const dist = Math.hypot(p.x - e.x, ahead);
  const closing = Math.max(0, -p.vz);
  const st = STATS[e.type];
  e.timer -= dt;
  if (e.mode === 0) {
    const mid = (e.minX + e.maxX) / 2;
    const amp = (e.maxX - e.minX) / 2;
    if (dist < 26 && ahead > -3) {
      // Step into the runner's lane and square up.
      const tx = Math.max(e.minX, Math.min(e.maxX, p.x));
      const dx = tx - e.x;
      const sp = Math.min(Math.abs(dx) / Math.max(dt, 1e-4), st.pace) * Math.sign(dx);
      e.x += sp * dt;
      e.walk += Math.abs(sp) * dt * 3;
      faceTo(e, p.x, p.z, dt);
      if (e.type === 'hunter' && !e.blinked && dist < 19) {
        e.blinked = true;
        const side = e.x > (e.minX + e.maxX) / 2 ? -1 : 1;
        energyBurst(e.x, e.y + 1.1, e.z, 1.8, 3, 0.2, 0.4, 0.35);
        e.vx = side * 15;
      }
      if (e.cd <= 0 && dist < st.range + closing * (st.windup + 0.21) && Math.abs(p.y - e.y) < 3) { e.mode = 1; e.timer = st.windup; }
    } else {
      const nx = mid + Math.sin(rt.time * 0.55 + e.phase) * amp;
      faceTo(e, e.x + (nx - e.x) * 50, e.z + 0.2, dt);
      e.x += Math.max(-3, Math.min(3, (nx - e.x) * 4)) * dt;
      e.walk += dt * 5;
    }
  } else if (e.mode === 1) {
    faceTo(e, p.x, p.z, dt);
    if (e.timer <= 0) {
      e.mode = 2;
      e.timer = st.swing;
      e.struck = false;
      const l = dist || 1;
      e.vx = ((p.x - e.x) / l) * st.lunge;
      e.vz = (ahead / l) * st.lunge;
    }
  } else if (e.mode === 2) {
    if (!e.struck && dist < st.reach && Math.abs(p.y - e.y) < 1.7) {
      e.struck = true;
      if (p.parryTime > 0) {
        parried((e.x + p.x) / 2, p.y + 1.3, (e.z + p.z) / 2);
        e.hp -= 5;
        if (e.hp <= 0) kill(e, 'Perfect Parry', true, e.vx * -1.2, -14);
        else { addCombo(1); award(250, 'Perfect Parry'); e.flash = 1; e.mode = 3; e.timer = 1.5; e.vx = e.vz = 0; }
        return;
      }
      if (hurtPlayer(p.blocking ? st.damage / 3 : st.damage, e.x < p.x ? 0.06 : -0.06, 0.03)) {
        audio.hit(e.type === 'titan' ? 2 : 1);
        if (e.type === 'titan') { p.vz = Math.max(p.vz, 0) + 9; p.vy = Math.max(p.vy, 4); rt.shake = 0.8; }
      }
    }
    if (e.timer <= 0) { e.mode = 3; e.timer = st.recover; e.vx = e.vz = 0; }
  } else if (e.timer <= 0) { e.mode = 0; e.cd = 1; }

  e.x += e.vx * dt;
  e.z += e.vz * dt;
  if (e.mode !== 2) { const k = Math.exp(-dt * 6); e.vx *= k; e.vz *= k; }
}

function stepDrone(e: Enemy, dt: number) {
  const p = rt.player;
  const mid = (e.minX + e.maxX) / 2;
  const amp = (e.maxX - e.minX) / 2;
  const dist = Math.hypot(p.x - e.x, p.z - e.z);
  e.timer -= dt;
  e.vx *= Math.exp(-dt * 5);
  e.vz *= Math.exp(-dt * 5);
  e.x += (mid + Math.sin(rt.time * 0.8 + e.phase) * amp * 0.75 - e.x) * Math.min(1, dt * 2) + e.vx * dt;
  e.y = e.baseY + Math.sin(rt.time * 2.1 + e.phase) * 0.28;
  e.z += (e.baseZ - e.z) * Math.min(1, dt) + e.vz * dt;
  faceTo(e, p.x, p.z, dt);
  const inFront = p.z - e.z > 5;
  if (e.mode === 0) {
    if (dist < 44 && inFront && e.cd <= 0) { e.mode = 1; e.timer = 0.5; }
  } else if (e.mode === 1) {
    if (e.timer <= 0) { if (inFront) fireBolt(e); e.mode = 0; e.cd = 1.5; }
  } else if (e.timer <= 0) e.mode = 0;
}

function stepBolts(dt: number) {
  const p = rt.player;
  for (const b of bolts) {
    if (!b.active) continue;
    b.life -= dt;
    if (b.life <= 0) { b.active = false; continue; }
    if (b.reflected) {
      const o = enemies.find((e) => e.active && e.id === b.owner);
      if (!o) { b.active = false; continue; }
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const dz = o.z - b.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      if (d < 70 * dt + 0.8) { b.active = false; kill(o, 'Perfect Parry', true, 0, -12); continue; }
      b.vx = (dx / d) * 70; b.vy = (dy / d) * 70; b.vz = (dz / d) * 70;
    }
    // Sweep against the chest so bolts cannot tunnel at low frame rates.
    const rx = p.x - b.x;
    const ry = p.y + p.height * 0.6 - b.y;
    const rz = p.z - b.z;
    const sx = b.vx * dt;
    const sy = b.vy * dt;
    const sz = b.vz * dt;
    if (!b.reflected) {
      const l2 = sx * sx + sy * sy + sz * sz || 1;
      const t = Math.max(0, Math.min(1, (rx * sx + ry * sy + rz * sz) / l2));
      const d = Math.hypot(rx - sx * t, ry - sy * t, rz - sz * t);
      if (p.parryTime > 0 && d < 3.4) {
        b.reflected = true;
        b.life = 3;
        parried(b.x, b.y, b.z);
        continue;
      }
      if (d < 0.75) {
        b.active = false;
        if (hurtPlayer(p.blocking ? 4 : 12, rx > 0 ? 0.04 : -0.04, 0.02)) audio.laser();
        continue;
      }
    }
    b.x += sx; b.y += sy; b.z += sz;
  }
}

export function stepEnemies(dt: number) {
  spawnFresh();
  stepPunch(dt);
  const p = rt.player;
  for (const e of enemies) {
    if (!e.active) continue;
    if (e.z > p.z + 40) { e.active = false; continue; }
    e.flash = Math.max(0, e.flash - dt * 5);
    e.cd -= dt;
    if (e.z < p.z - 130) continue;
    if (e.type === 'drone') stepDrone(e, dt); else stepBot(e, dt);
  }
  stepBolts(dt);
  stepCombo(dt);
}
