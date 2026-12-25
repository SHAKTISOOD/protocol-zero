/** Shared types + tuning constants. Units: metres, seconds, radians. The track runs along -Z. */

export const PALETTE = {
  void: '#06070d',
  metal: '#0f1422',
  cyan: '#00f0ff',
  magenta: '#ff007f',
  amber: '#ffb800',
  red: '#ff1f3d',
} as const;

export const PHYS = {
  gravity: 30,
  radius: 0.4,
  standHeight: 1.8,
  slideHeight: 0.8,
  eyeStand: 1.66,
  eyeSlide: 0.72,
  runSpeed: 11,
  sprintBonus: 8,
  groundAccel: 60,
  airAccel: 24,
  friction: 45,
  overspeedDecay: 9,
  jumpVel: 11,
  doubleJumpVel: 10.5,
  coyote: 0.13,
  jumpBuffer: 0.14,
  slideMaxSpeed: 25,
  dashSpeed: 32,
  dashTime: 0.2,
  dashCost: 30,
  grappleDrain: 42,
  grappleRange: 38,
  grappleSpeed: 28,
  energyRegen: 10,
  wallMaxTime: 1.9,
  wallGravity: 5,
  wallRoll: (12 * Math.PI) / 180,
  vaultHeight: 1.4,
  padVel: 21,
} as const;

export type ChunkKind = 'start' | 'runway' | 'combat' | 'wallrun' | 'pad' | 'islands';

/** Solid axis-aligned box used by the collision sweeps. */
export interface Solid {
  minX: number; maxX: number;
  minY: number; maxY: number;
  minZ: number; maxZ: number;
  kind: 'roof' | 'crate' | 'wall';
}

export interface Rooftop {
  x: number; top: number; zNear: number; length: number; width: number;
  /** Vertical thickness. Tall = skyscraper, thin = floating platform. */
  body: number;
  accent: 0 | 1 | 2;
}

export interface Crate { x: number; y: number; z: number; w: number; h: number; d: number }

export interface LaserBarrier {
  x: number; z: number; width: number; floor: number;
  /** Beam band above the roof. `high` = slide under, low = jump over. */
  y0: number; y1: number; high: boolean;
}

export interface JumpPad { x: number; y: number; z: number; w: number; d: number }

export interface WallPanel {
  id: number;
  /** X of the runnable face. side -1 = wall sits on the player's left. */
  faceX: number; side: -1 | 1;
  minY: number; maxY: number; minZ: number; maxZ: number;
  color: 0 | 1 | 2;
}

export type EnemyType = 'bot' | 'drone' | 'titan' | 'hunter';
export interface EnemySpawn {
  id: number; type: EnemyType;
  x: number; y: number; z: number;
  minX: number; maxX: number; phase: number; floor: number;
}

export interface Tower { x: number; z: number; w: number; d: number; top: number; seed: number; accent: 0 | 1 | 2 }
export interface Billboard { x: number; y: number; z: number; w: number; h: number; rotY: number; art: number }
export interface Tree { x: number; y: number; z: number; s: number; rot: number }

export interface Chunk {
  index: number;
  kind: ChunkKind;
  zStart: number;
  zEnd: number;
  minTop: number;
  roofs: Rooftop[];
  crates: Crate[];
  lasers: LaserBarrier[];
  pads: JumpPad[];
  walls: WallPanel[];
  enemies: EnemySpawn[];
  towers: Tower[];
  billboards: Billboard[];
  trees: Tree[];
  solids: Solid[];
}

/** One glowing debris cube (stored in typed arrays, see fx.ts). */
export interface VoxelBurst {
  x: number; y: number; z: number; floor: number;
  color: string; count: number; vx: number; vz: number;
}

export type MoveState = 'run' | 'slide' | 'wallrun' | 'dash' | 'punch';
