/** Parkour physics: swept AABB against generated chunk data. Pure numbers, no React, no Three. */
import { useGame } from '../store/gameStore';
import { audio } from '../audio/synthAudio';
import type { LevelGenerator } from './levelGenerator';
import { EV, rt, type InputState, type PlayerState } from './runtime';
import { PHYS, type Solid, type WallPanel } from './types';

const EPS = 0.02;

function overlap(p: PlayerState, lvl: LevelGenerator, eps: number): Solid | null {
  const r = PHYS.radius;
  for (const c of lvl.chunks) {
    if (p.z - r > c.zStart + 4 || p.z + r < c.zEnd - 4) continue;
    for (const s of c.solids) {
      if (p.x + r > s.minX && p.x - r < s.maxX && p.z + r > s.minZ && p.z - r < s.maxZ &&
        p.y + eps < s.maxY && p.y + p.height - EPS > s.minY) return s;
    }
  }
  return null;
}

/** Low ledges and crates are vaulted instead of stopping the run dead. */
function tryVault(p: PlayerState, lvl: LevelGenerator, s: Solid): boolean {
  if (s.kind === 'wall') return false;
  const rise = s.maxY - p.y;
  if (rise > PHYS.vaultHeight || rise < 0) return false;
  const y = p.y;
  p.y = s.maxY + 0.001;
  if (overlap(p, lvl, EPS)) { p.y = y; return false; }
  if (rise > 0.3) {
    p.vy = Math.max(p.vy, 3.2);
    p.ev |= EV.VAULT;
  }
  return true;
}

function sweep(p: PlayerState, lvl: LevelGenerator, dx: number, dy: number, dz: number) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.25));
  dx /= n; dy /= n; dz /= n;
  const r = PHYS.radius;
  for (let i = 0; i < n; i++) {
    if (dx) {
      p.x += dx;
      const s = overlap(p, lvl, EPS);
      if (s && !tryVault(p, lvl, s)) {
        p.x = dx > 0 ? s.minX - r - 0.001 : s.maxX + r + 0.001;
        p.vx = 0;
        dx = 0;
      }
    }
    if (dz) {
      p.z += dz;
      const s = overlap(p, lvl, EPS);
      if (s && !tryVault(p, lvl, s)) {
        p.z = dz > 0 ? s.minZ - r - 0.001 : s.maxZ + r + 0.001;
        p.vz = 0;
        dz = 0;
      }
    }
    if (dy) {
      p.y += dy;
      const s = overlap(p, lvl, 0);
      if (s) {
        if (dy < 0) {
          p.y = s.maxY;
          if (!p.grounded) p.landSpeed = -p.vy;
          p.grounded = true;
          if (s.kind === 'roof') {
            const inset = 1.2;
            p.safeX = Math.min(s.maxX - inset, Math.max(s.minX + inset, p.x));
            p.safeY = s.maxY;
            p.safeZ = Math.min(s.maxZ - inset, Math.max(s.minZ + 3, p.z));
          }
        } else {
          p.y = s.minY - p.height - 0.001;
        }
        p.vy = 0;
        dy = 0;
      }
    }
  }
}

function findWall(p: PlayerState, lvl: LevelGenerator): WallPanel | null {
  for (const c of lvl.chunks) {
    for (const w of c.walls) {
      if (p.z > w.maxZ || p.z < w.minZ || p.y + 1.2 < w.minY || p.y + 0.6 > w.maxY) continue;
      const d = w.side * (w.faceX - p.x) - PHYS.radius;
      if (d > -0.3 && d < 1.0) return w;
    }
  }
  return null;
}

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));

export function hurtPlayer(amount: number, kx = 0, ky = 0): boolean {
  const p = rt.player;
  if (p.invuln > 0 || !p.alive) return false;
  // Energy doubles as a shield: it soaks up to 40% of each hit.
  const soak = Math.min(p.energy, amount * 0.4);
  p.energy -= soak;
  p.health = Math.max(0, p.health - (amount - soak));
  p.invuln = 0.7;
  rt.shake = Math.max(rt.shake, 0.55);
  rt.kickX += kx;
  rt.kickY += ky;
  rt.aberration = 1;
  useGame.setState((s) => ({ damageTick: s.damageTick + 1 }));
  if (p.health <= 0) p.alive = false;
  return true;
}

export function stepPlayer(p: PlayerState, inp: InputState, lvl: LevelGenerator, dt: number) {
  const g = PHYS;
  inp.jumpBuf -= dt;
  p.coyote -= dt;
  p.slideCd -= dt;
  p.dashCd -= dt;
  p.wallCd -= dt;
  p.invuln -= dt;
  p.energy = Math.min(100, p.energy + (p.grappling ? 0 : g.energyRegen * dt));

  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  let wx = -sin * inp.fwd + cos * inp.side;
  let wz = -cos * inp.fwd - sin * inp.side;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const moving = wl > 0.1;
  const speed = Math.hypot(p.vx, p.vz);
  const wasGrounded = p.grounded;

  // Momentum: running forward builds toward top speed, letting go bleeds it.
  if (inp.fwd > 0 && speed > 6) p.momentum = Math.min(1, p.momentum + dt * 0.42);
  else p.momentum = Math.max(0, p.momentum - dt * 1.4);
  const top = (g.runSpeed + g.sprintBonus * p.momentum) * (inp.fwd < 0 ? 0.6 : 1);

  /* --- slide --- */
  if (!p.sliding && inp.slide && p.grounded && speed > 5 && p.slideCd <= 0) {
    const boost = Math.min(g.slideMaxSpeed, Math.max(speed * 1.14, speed + 2.5)) / speed;
    if (boost > 1) { p.vx *= boost; p.vz *= boost; }
    p.sliding = true;
    p.slideTime = 0;
    p.ev |= EV.SLIDE;
  }
  if (p.sliding) {
    p.slideTime += dt;
    if ((!inp.slide && p.slideTime > 0.3) || speed < 4 || (!p.grounded && p.airTime > 0.25)) {
      p.sliding = false;
      p.slideCd = 0.35;
    }
  }
  const wantH = p.sliding ? g.slideHeight : g.standHeight;
  if (wantH < p.height) p.height = wantH;
  else if (wantH > p.height) {
    p.height = wantH;
    if (overlap(p, lvl, EPS)) p.height = g.slideHeight;
  }

  /* --- dash --- */
  if (inp.dash) {
    inp.dash = false;
    if (p.energy >= g.dashCost && p.dashCd <= 0) {
      p.energy -= g.dashCost;
      p.dashCd = 0.35;
      p.dashTime = g.dashTime;
      const c = Math.cos(p.pitch);
      const v = Math.max(g.dashSpeed, speed + 8);
      let dx = -sin;
      let dz = -cos;
      if (moving) { dx = wx / Math.max(wl > 1 ? 1 : wl, 0.01); dz = wz / Math.max(wl > 1 ? 1 : wl, 0.01); }
      p.vx = dx * v * Math.max(0.75, c);
      p.vz = dz * v * Math.max(0.75, c);
      p.vy = Math.max(1.5, Math.min(9, Math.sin(p.pitch) * v * 0.5));
      p.invuln = Math.max(p.invuln, 0.22);
      p.wallSide = 0;
      p.ev |= EV.DASH;
    } else p.ev |= EV.EMPTY;
  }

  /* --- grapple burst: fires a hard-light anchor along the view and reels toward it --- */
  if (inp.grapple && !p.grappling && p.energy > 15 && p.dashCd <= 0) {
    const c = Math.cos(p.pitch);
    p.grappling = true;
    p.gx = p.x - sin * c * g.grappleRange;
    p.gy = p.y + 1.5 + Math.max(0.1, Math.sin(p.pitch)) * g.grappleRange;
    p.gz = p.z - cos * c * g.grappleRange;
    p.wallSide = 0;
    p.ev |= EV.GRAPPLE;
  }
  if (p.grappling) {
    const dx = p.gx - p.x;
    const dy = p.gy - p.y - 1.5;
    const dz = p.gz - p.z;
    const d = Math.hypot(dx, dy, dz);
    p.energy = Math.max(0, p.energy - g.grappleDrain * dt);
    if (!inp.grapple || d < 4 || p.energy <= 0) {
      p.grappling = false;
      p.dashCd = 0.3;
      inp.grapple = false;
      p.jumps = Math.min(p.jumps, 1);
    } else {
      p.vx = damp(p.vx, (dx / d) * g.grappleSpeed, 7, dt);
      p.vy = damp(p.vy, (dy / d) * g.grappleSpeed, 7, dt);
      p.vz = damp(p.vz, (dz / d) * g.grappleSpeed, 7, dt);
    }
  }

  /* --- horizontal movement --- */
  const dashing = p.dashTime > 0;
  if (dashing) p.dashTime -= dt;
  else if (!p.grappling && p.wallSide === 0) {
    if (p.sliding) {
      // Slides keep their line, with a little steering and slow decay.
      const v = Math.hypot(p.vx, p.vz);
      const nv = Math.max(0, v - (v > 17 ? 4 : 2.2) * dt);
      let nx = p.vx + wx * 9 * dt;
      let nz = p.vz + wz * 9 * dt;
      const l = Math.hypot(nx, nz) || 1;
      nx = (nx / l) * nv; nz = (nz / l) * nv;
      p.vx = nx; p.vz = nz;
    } else {
      const v = Math.hypot(p.vx, p.vz);
      const over = v > top;
      const target = over ? Math.max(top, v - g.overspeedDecay * dt * (p.grounded ? 1.5 : 0.5)) : top;
      const accel = p.grounded ? (moving ? g.groundAccel : g.friction) : moving ? g.airAccel : 2;
      const tx = moving ? wx * target : 0;
      const tz = moving ? wz * target : 0;
      const ax = tx - p.vx;
      const az = tz - p.vz;
      const al = Math.hypot(ax, az);
      const step = accel * dt;
      if (al <= step) { p.vx = tx; p.vz = tz; } else { p.vx += (ax / al) * step; p.vz += (az / al) * step; }
    }
  }

  /* --- wall-run --- */
  if (p.wallSide === 0) {
    if (!p.grounded && !p.grappling && inp.fwd > 0 && p.airTime > 0.08 && Math.abs(p.vz) > 6) {
      const w = findWall(p, lvl);
      if (w && (w.id !== p.lastWallId || p.wallCd <= 0)) {
        p.wallSide = w.side;
        p.wallId = p.lastWallId = w.id;
        p.wallTime = 0;
        p.dashTime = 0;
        p.jumps = 0;
        p.vy = Math.max(Math.min(p.vy * 0.4, 4), 1.8);
        p.ev |= EV.WALL;
      }
    }
  }
  if (p.wallSide !== 0) {
    const w = findWall(p, lvl);
    p.wallTime += dt;
    if (!w || w.id !== p.wallId || p.wallTime > g.wallMaxTime || p.grounded || inp.fwd <= 0) {
      p.wallSide = 0;
      p.wallCd = 0.5;
      p.coyote = g.coyote;
    } else {
      p.x = damp(p.x, w.faceX - w.side * (g.radius + 0.05), 14, dt);
      p.vx = 0;
      const dir = Math.sign(p.vz) || -1;
      const want = Math.max(top, 15);
      p.vz = damp(p.vz, dir * Math.max(want, Math.min(Math.abs(p.vz), 24)), 4, dt);
      p.vy -= g.wallGravity * dt;
    }
  }

  /* --- jump --- */
  if (inp.jumpBuf > 0) {
    if (p.wallSide !== 0) {
      p.vy = 10.5;
      p.vx = -p.wallSide * 8;
      p.vz *= 1.05;
      p.wallSide = 0;
      p.wallCd = 0.6;
      p.jumps = 1;
      p.airTime = 0.01;
      inp.jumpBuf = 0;
      p.ev |= EV.WALLJUMP;
    } else if (p.grounded || p.coyote > 0) {
      p.vy = p.sliding ? g.jumpVel + 0.6 : g.jumpVel;
      p.grounded = false;
      p.coyote = 0;
      p.jumps = 1;
      p.sliding = false;
      p.airTime = 0.01;
      inp.jumpBuf = 0;
      p.ev |= EV.JUMP;
    } else if (p.jumps < 2) {
      p.vy = g.doubleJumpVel;
      p.jumps = 2;
      inp.jumpBuf = 0;
      p.grappling = false;
      p.ev |= EV.DOUBLE;
    }
  }

  /* --- gravity + integrate --- */
  if (!p.grappling && p.wallSide === 0) {
    p.vy -= g.gravity * dt * (dashing ? 0.15 : 1);
    if (inp.slide && !p.grounded && p.vy < 4 && p.airTime > 0.2) p.vy -= 16 * dt;
  }
  p.vy = Math.max(p.vy, -48);
  p.grounded = false;
  sweep(p, lvl, p.vx * dt, p.vy * dt, p.vz * dt);

  if (p.grounded) {
    if (!wasGrounded && p.airTime > 0.12) p.ev |= EV.LAND;
    p.airTime = 0;
    p.jumps = 0;
    p.coyote = g.coyote;
    p.lastWallId = -1;
    p.grappling = false;
  } else {
    if (wasGrounded && p.jumps === 0) p.coyote = g.coyote;
    if (p.jumps === 0 && p.coyote <= 0 && p.wallSide === 0) p.jumps = 1;
    p.airTime += dt;
  }

  /* --- pads, lasers, falling --- */
  let floor = Infinity;
  for (const c of lvl.chunks) {
    if (p.z < c.zEnd - 30 || p.z > c.zStart + 12) continue;
    floor = Math.min(floor, c.minTop);
    for (const pad of c.pads) {
      if (p.grounded && Math.abs(p.x - pad.x) < pad.w / 2 + 0.3 && Math.abs(p.z - pad.z) < pad.d / 2 + 0.3) {
        p.vy = g.padVel;
        p.grounded = false;
        p.sliding = false;
        p.jumps = 1;
        p.airTime = 0.01;
        p.ev |= EV.PAD;
      }
    }
    for (const l of c.lasers) {
      if (p.invuln > 0 || Math.abs(p.z - l.z) > 0.35 + Math.abs(p.vz) * dt * 0.5 || Math.abs(p.x - l.x) > l.width / 2) continue;
      if (p.y + p.height > l.floor + l.y0 && p.y < l.floor + l.y1 && hurtPlayer(20, 0, 0.12)) {
        p.vx *= 0.55;
        p.vz *= 0.55;
        p.momentum *= 0.4;
        p.ev |= EV.LASER;
      }
    }
  }
  if (floor !== Infinity && p.y < floor - 20) {
    p.invuln = 0;
    hurtPlayer(34);
    if (p.alive) {
      p.x = p.safeX; p.y = p.safeY + 0.05; p.z = p.safeZ;
      p.vx = p.vy = p.vz = 0;
      p.momentum = 0;
      p.sliding = p.grappling = false;
      p.wallSide = 0;
      p.dashTime = 0;
      p.airTime = 0;
      p.jumps = 0;
      p.invuln = 1.4;
      p.ev |= EV.FALL;
    }
  }
  p.distance = Math.max(p.distance, -p.z);
}

/** Turns this frame's event bits into sound and camera response. */
export function flushPlayerEvents() {
  const p = rt.player;
  const ev = p.ev;
  if (!ev) return;
  p.ev = 0;
  if (ev & EV.JUMP) audio.jump(1);
  if (ev & EV.DOUBLE) audio.jump(1.4);
  if (ev & EV.WALLJUMP) { audio.jump(1.2); rt.shake = Math.max(rt.shake, 0.12); }
  if (ev & EV.VAULT) audio.land(0.4);
  if (ev & EV.LAND) audio.land(Math.min(1, p.landSpeed / 24));
  if (ev & EV.DASH) {
    audio.dash();
    rt.aberration = 1;
    rt.shake = Math.max(rt.shake, 0.2);
    useGame.setState((s) => ({ dashTick: s.dashTick + 1 }));
  }
  if (ev & EV.GRAPPLE) {
    audio.grapple();
    rt.aberration = Math.max(rt.aberration, 0.7);
    useGame.setState((s) => ({ dashTick: s.dashTick + 1 }));
  }
  if (ev & EV.PAD) { audio.pad(); rt.aberration = Math.max(rt.aberration, 0.5); }
  if (ev & EV.LASER) audio.laser();
  if (ev & EV.FALL) audio.laser();
  if (ev & EV.EMPTY) audio.empty();
  if (ev & EV.PUNCH) audio.swing(p.punchStage);
}
