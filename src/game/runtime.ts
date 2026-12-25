/**
 * Mutable per-frame state shared by the simulation and renderers. It deliberately lives outside
 * React and Zustand: the hot loop reads and writes plain numbers here and allocates nothing.
 */
import { LevelGenerator } from './levelGenerator';
import type { MoveState } from './types';

export interface InputState {
  fwd: number; side: number;
  /** Seconds left on the buffered press. */
  jumpBuf: number;
  slide: boolean;
  dash: boolean; grapple: boolean;
  punch: boolean;
  parry: boolean; parryHeld: boolean;
}

export const createInput = (): InputState => ({
  fwd: 0, side: 0, jumpBuf: 0, slide: false, dash: false, grapple: false, punch: false, parry: false, parryHeld: false,
});

export interface PlayerState {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number; pitch: number;
  height: number;
  momentum: number;
  grounded: boolean; coyote: number; jumps: number; airTime: number;
  sliding: boolean; slideTime: number; slideCd: number;
  dashTime: number; dashCd: number;
  wallSide: -1 | 0 | 1; wallTime: number; wallId: number; lastWallId: number; wallCd: number;
  grappling: boolean; gx: number; gy: number; gz: number;
  safeX: number; safeY: number; safeZ: number;
  health: number; energy: number; alive: boolean; invuln: number;
  /** Combat */
  punchStage: number; punchTime: number; punchHit: boolean; punchQueued: boolean; chainTime: number;
  parryTime: number; parryCd: number; blocking: boolean;
  /** Event bits raised this frame, consumed by the controller for sound and camera kicks. */
  ev: number;
  landSpeed: number;
  distance: number;
}

export const EV = {
  JUMP: 1, DOUBLE: 2, LAND: 4, SLIDE: 8, DASH: 16, WALL: 32, WALLJUMP: 64, PAD: 128, GRAPPLE: 256,
  FALL: 512, VAULT: 1024, LASER: 2048, PUNCH: 4096, PARRY: 8192, EMPTY: 16384,
} as const;

export const createPlayer = (): PlayerState => ({
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, height: 1.8, momentum: 0,
  grounded: true, coyote: 0, jumps: 0, airTime: 0,
  sliding: false, slideTime: 0, slideCd: 0, dashTime: 0, dashCd: 0,
  wallSide: 0, wallTime: 0, wallId: -1, lastWallId: -1, wallCd: 0,
  grappling: false, gx: 0, gy: 0, gz: 0,
  safeX: 0, safeY: 0, safeZ: 0,
  health: 100, energy: 100, alive: true, invuln: 0,
  punchStage: 0, punchTime: 9, punchHit: false, punchQueued: false, chainTime: 9,
  parryTime: 0, parryCd: 0, blocking: false,
  ev: 0, landSpeed: 0, distance: 0,
});

export const rt = {
  level: new LevelGenerator(),
  player: createPlayer(),
  input: createInput(),
  /** Simulated seconds since the run started. */
  time: 0,
  /** Delta used by every sim system this frame (0 when paused, tiny during hit-stop). */
  dt: 0,
  hitStop: 0,
  shake: 0,
  /** Directional camera kick, springs back to 0. */
  kickX: 0, kickY: 0,
  /** 0..1 chromatic aberration spike. */
  aberration: 0,
  /** performance.now() time at which controls unlock (multiplayer countdown). */
  startAt: 0,
  multiplayer: false,
  /** Bumped on every (re)start so systems can clear pooled state. */
  runId: 0,
  combo: 1, comboHits: 0, comboTimer: 0, comboMax: 1,
  bonus: 0,

  /** Set by the network layer. */
  onKill: null as null | ((enemyId: number) => void),
  onPunch: null as null | ((x: number, y: number, z: number, dx: number, dz: number, range: number) => boolean),
};

export function moveState(): MoveState {
  const p = rt.player;
  if (p.punchTime < 0.3) return 'punch';
  if (p.dashTime > 0 || p.grappling) return 'dash';
  if (p.wallSide !== 0) return 'wallrun';
  if (p.sliding) return 'slide';
  return 'run';
}

export function resetRun(seed: number) {
  rt.level.reset(seed);
  const { yaw, pitch } = rt.player;
  Object.assign(rt.player, createPlayer());
  if (!Number.isFinite(yaw + pitch)) { rt.player.yaw = 0; rt.player.pitch = 0; }
  Object.assign(rt.input, createInput());
  rt.time = 0;
  rt.hitStop = rt.shake = rt.kickX = rt.kickY = rt.aberration = 0;
  rt.combo = 1;
  rt.comboHits = rt.comboTimer = rt.bonus = 0;
  rt.comboMax = 1;
  rt.runId++;
}
