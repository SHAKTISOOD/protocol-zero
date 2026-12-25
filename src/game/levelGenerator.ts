import type { Chunk, ChunkKind, EnemyType, Solid } from './types';

const VIEW_AHEAD = 270;
const KEEP_BEHIND = 70;
export const CHUNKS_PER_SECTOR = 6;

export function hash2(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b + 0x7f4a7c15) | 0, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** mulberry32: identical output in every browser, which is what keeps multiplayer worlds in step. */
class Rng {
  private s = 0;
  seed(v: number) { this.s = v >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  sign(): -1 | 1 { return this.next() < 0.5 ? -1 : 1; }
}

const emptyChunk = (): Chunk => ({
  index: 0, kind: 'runway', zStart: 0, zEnd: 0, minTop: 0,
  roofs: [], crates: [], lasers: [], pads: [], walls: [], enemies: [],
  towers: [], billboards: [], trees: [], solids: [],
});

/**
 * Endless rooftop generator. Each chunk's random stream depends only on (seed, chunk index), and chunks
 * are always built in order, so the same seed gives the same city no matter how fast a player moves.
 */
export class LevelGenerator {
  seed = 1;
  /** Active chunks, nearest first. */
  chunks: Chunk[] = [];
  /** Bumped whenever chunks are added or recycled, so renderers know to refresh. */
  version = 0;
  /** Chunks generated since the enemy system last looked. */
  fresh: Chunk[] = [];

  private pool: Chunk[] = [];
  private rng = new Rng();
  private next = 0;
  private x = 0;
  private top = 0;
  private z = 0;
  private lastKind: ChunkKind = 'start';

  reset(seed: number) {
    this.seed = seed >>> 0;
    for (const c of this.chunks) this.pool.push(c);
    this.chunks.length = 0;
    this.fresh.length = 0;
    this.next = 0;
    this.x = 0;
    this.top = 0;
    this.z = 12;
    this.lastKind = 'start';
    this.version++;
    this.update(0);
  }

  update(playerZ: number) {
    while (this.z > playerZ - VIEW_AHEAD) this.generate();
    while (this.chunks.length && this.chunks[0].zEnd > playerZ + KEEP_BEHIND) {
      this.pool.push(this.chunks.shift()!);
      this.version++;
    }
  }

  chunkAt(z: number): Chunk | null {
    for (const c of this.chunks) if (z <= c.zStart && z > c.zEnd) return c;
    return null;
  }

  private generate() {
    const c = this.pool.pop() ?? emptyChunk();
    c.roofs.length = c.crates.length = c.lasers.length = c.pads.length = c.walls.length = 0;
    c.enemies.length = c.towers.length = c.billboards.length = c.trees.length = c.solids.length = 0;
    const i = this.next++;
    const r = this.rng;
    r.seed(hash2(this.seed, i));
    const diff = Math.min(1, i / 36);
    c.index = i;
    c.zStart = this.z;
    c.minTop = this.top;
    c.kind = i === 0 ? 'start' : this.pickKind(i);
    this.lastKind = c.kind;

    switch (c.kind) {
      case 'start': this.buildStart(c); break;
      case 'runway': this.buildRunway(c, diff); break;
      case 'combat': this.buildCombat(c, diff); break;
      case 'wallrun': this.buildWallrun(c, diff); break;
      case 'pad': this.buildPad(c, diff); break;
      case 'islands': this.buildIslands(c, diff); break;
    }
    c.zEnd = this.z;
    this.decorate(c);
    this.chunks.push(c);
    this.fresh.push(c);
    this.version++;
  }

  private pickKind(i: number): ChunkKind {
    // A fixed opening teaches one mechanic at a time, then the mix is random.
    if (i === 1) return 'runway';
    if (i === 2) return 'wallrun';
    if (i === 3) return 'combat';
    const r = this.rng;
    for (let tries = 0; tries < 4; tries++) {
      const v = r.next();
      const k: ChunkKind = v < 0.32 ? 'runway' : v < 0.52 ? 'wallrun' : v < 0.7 ? 'combat' : v < 0.85 ? 'pad' : 'islands';
      if (k !== this.lastKind || k === 'runway') return k;
    }
    return 'runway';
  }

  /* ---------- building blocks ---------- */

  private solid(c: Chunk, x: number, w: number, y0: number, y1: number, z0: number, z1: number, kind: Solid['kind']) {
    c.solids.push({ minX: x - w / 2, maxX: x + w / 2, minY: y0, maxY: y1, minZ: z0, maxZ: z1, kind });
  }

  private roof(c: Chunk, length: number, width: number, body = 90) {
    const r = this.rng;
    c.roofs.push({ x: this.x, top: this.top, zNear: this.z, length, width, body, accent: r.int(0, 2) as 0 | 1 | 2 });
    this.solid(c, this.x, width, this.top - body, this.top, this.z - length, this.z, 'roof');
    c.minTop = Math.min(c.minTop, this.top);
    this.z -= length;
  }

  /** Steps over a gap to the next roof, keeping the track inside a comfortable height band. */
  private gap(dist: number, dyMin: number, dyMax: number, sway = 4) {
    const r = this.rng;
    this.z -= dist;
    let dy = r.range(dyMin, dyMax);
    if (this.top + dy < -9) dy = Math.abs(dy) * 0.4;
    if (this.top + dy > 20) dy = -Math.abs(dy) - 2;
    this.top += Math.min(dy, 1.3);
    this.x = Math.max(-12, Math.min(12, this.x + r.range(-sway, sway)));
  }

  private crate(c: Chunk, x: number, z: number, w: number, h: number, d: number) {
    c.crates.push({ x, y: this.top, z, w, h, d });
    this.solid(c, x, w, this.top, this.top + h, z - d / 2, z + d / 2, 'crate');
  }

  private laser(c: Chunk, z: number, width: number, high: boolean) {
    c.lasers.push({
      x: this.x, z, width, floor: this.top, high,
      y0: high ? 1.05 : 0.18, y1: high ? 2.1 : 0.72,
    });
  }

  private enemy(c: Chunk, type: EnemyType, x: number, z: number, width: number) {
    const r = this.rng;
    const half = width / 2 - 1;
    c.enemies.push({
      id: c.index * 32 + c.enemies.length, type, x, z,
      y: type === 'drone' ? this.top + r.range(1.7, 2.9) : this.top,
      minX: this.x - half, maxX: this.x + half,
      phase: r.next() * Math.PI * 2, floor: this.top,
    });
  }

  /* ---------- chunk recipes ---------- */

  private buildStart(c: Chunk) {
    this.roof(c, 76, 8);
    this.enemy(c, 'bot', this.x + 0.6, this.z + 22, 6);
  }

  private buildRunway(c: Chunk, diff: number) {
    const r = this.rng;
    const drop = r.chance(0.25);
    this.gap(r.range(4.5, 7.5) + diff * 4, drop ? -6 : -2.2, drop ? -3 : 1.2);
    const len = r.range(38, 56);
    const w = r.range(7, 10);
    const near = this.z;
    this.roof(c, len, w);
    const step = 14 - diff * 3;
    for (let d = 13; d < len - 9; d += step + r.range(0, 2)) {
      const z = near - d;
      const v = r.next();
      if (v < 0.22) this.laser(c, z, w, false);
      else if (v < 0.45) this.laser(c, z, w, true);
      else if (v < 0.63) {
        const cw = w * r.range(0.35, 0.55);
        this.crate(c, this.x + r.sign() * (w / 2 - cw / 2 - 0.3), z, cw, r.range(0.9, 1.25), r.range(1.4, 2.6));
      } else if (v < 0.83) this.enemy(c, c.index >= 7 && r.chance(0.28) ? 'hunter' : 'bot', this.x + r.range(-1.5, 1.5), z, w);
      else this.enemy(c, 'drone', this.x + r.range(-2, 2), z, w);
    }
  }

  private buildCombat(c: Chunk, diff: number) {
    const r = this.rng;
    this.gap(r.range(4, 7) + diff * 3, -2, 1);
    const len = r.range(44, 54);
    const w = r.range(12, 15);
    const near = this.z;
    this.roof(c, len, w);
    const bots = 2 + (r.chance(0.3 + diff * 0.6) ? 1 : 0);
    // Heavier opponents join once the basics have been taught.
    const titan = c.index >= 6 && r.chance(0.35 + diff * 0.25);
    const hunter = c.index >= 5 && r.chance(0.35 + diff * 0.25);
    for (let i = 0; i < bots; i++) this.enemy(c, i === 1 && titan ? 'titan' : i === 0 && hunter ? 'hunter' : 'bot', this.x + r.range(-3, 3), near - 14 - i * 10 - r.range(0, 3), w);
    const drones = 1 + (r.chance(0.25 + diff * 0.6) ? 1 : 0);
    for (let i = 0; i < drones; i++) this.enemy(c, 'drone', this.x + r.range(-4, 4), near - 22 - i * 12, w);
    this.crate(c, this.x - w / 2 + 1.7, near - 18, 2.6, 1.1, 3);
    this.crate(c, this.x + w / 2 - 1.7, near - 31, 2.6, 1.1, 3);
  }

  private buildWallrun(c: Chunk, diff: number) {
    const r = this.rng;
    // Short launch deck, a long void with neon walls, then a landing deck.
    this.gap(r.range(4, 6), -1.5, 0.8);
    this.roof(c, r.range(15, 19), 8);
    const span = r.range(25, 30) + diff * 4;
    const from = this.z + 3.5;
    const to = this.z - span - 1;
    const color = r.int(0, 2) as 0 | 1 | 2;
    const both = r.chance(0.45);
    const side = r.sign();
    for (const s of both ? ([-1, 1] as const) : ([side] as const)) {
      const faceX = this.x + s * 3.5;
      const y0 = this.top - 3;
      const y1 = this.top + 6.5;
      c.walls.push({ id: c.index * 2 + (s > 0 ? 1 : 0), faceX, side: s, minY: y0, maxY: y1, minZ: to, maxZ: from, color });
      this.solid(c, faceX + s * 0.3, 0.6, y0, y1, to, from, 'wall');
    }
    this.z -= span;
    this.top -= r.range(0, 1.2);
    const near = this.z;
    this.roof(c, r.range(22, 28), 8.5);
    if (r.chance(0.6)) this.enemy(c, r.chance(0.5) ? 'bot' : 'drone', this.x, near - 14, 8);
  }

  private buildPad(c: Chunk, diff: number) {
    const r = this.rng;
    this.gap(r.range(4, 6.5) + diff * 2, -2, 0.8);
    const len = r.range(20, 26);
    const near = this.z;
    this.roof(c, len, 8);
    c.pads.push({ x: this.x, y: this.top, z: this.z + 3.2, w: 5, d: 2.8 });
    if (r.chance(0.5)) this.laser(c, near - 10, 8, r.chance(0.5));
    this.z -= r.range(8, 11);
    this.top += this.top > 14 ? 2 : r.range(3.8, 4.8);
    this.x = Math.max(-12, Math.min(12, this.x + r.range(-1.5, 1.5)));
    const near2 = this.z;
    this.roof(c, r.range(26, 32), 10);
    this.enemy(c, 'drone', this.x, near2 - 18, 9);
    if (r.chance(0.5)) this.enemy(c, 'bot', this.x, near2 - 22, 9);
  }

  private buildIslands(c: Chunk, diff: number) {
    const r = this.rng;
    const n = r.int(3, 5);
    for (let i = 0; i < n; i++) {
      this.gap(r.range(4.5, 6.5) + diff * 2, -1.4, 1, 2.6);
      this.roof(c, r.range(7.5, 10), r.range(5.5, 7), 1.5);
      if (i === n - 2 && r.chance(0.6)) this.enemy(c, 'drone', this.x, this.z + 4, 6);
    }
  }

  /** Flanking towers, holo billboards and planters. Visual only, but still seeded. */
  private decorate(c: Chunk) {
    const r = this.rng;
    if (c.index === 0) { this.decorateStart(c); return; }
    const cx = (c.roofs[0].x + c.roofs[c.roofs.length - 1].x) / 2;
    const base = c.roofs[0].top;
    for (const s of [-1, 1] as const) {
      let billboard = r.chance(0.65);
      for (let z = c.zStart - r.range(6, 20); z > c.zEnd; z -= r.range(28, 46)) {
        const w = r.range(9, 16);
        const d = r.range(11, 18);
        const low = r.chance(0.6);
        const x = cx + s * (14 + r.range(low ? 0 : 3, low ? 7 : 16) + w / 2);
        const top = base + (low ? r.range(-7, 1) : r.range(9, 30));
        c.towers.push({ x, z, w, d, top, seed: r.next(), accent: r.int(0, 2) as 0 | 1 | 2 });
        if (low && r.chance(0.7)) c.trees.push({ x: x - s * (w / 2 - 2.4), y: top, z: z + r.range(-3, 3), s: r.range(0.9, 1.4), rot: r.next() * 6 });
        if (!low && billboard) {
          billboard = false;
          const h = r.range(12, 16);
          c.billboards.push({ x: x - s * (w / 2 - 1), y: base + h / 2 + 1, z: z + d / 2 + 3.5, w: h * 0.72, h, rotY: -s * 0.6, art: r.int(0, 3) });
        }
      }
    }
  }

  /** Hand-placed opening shot: portrait hologram and blossoms left, brand banner right, spire ahead. */
  private decorateStart(c: Chunk) {
    const tower = (x: number, z: number, w: number, d: number, top: number, seed: number, accent: 0 | 1 | 2) => c.towers.push({ x, z, w, d, top, seed, accent });
    tower(-27, 0, 20, 22, 26, 0.62, 1);
    tower(-30, -34, 18, 18, 34, 0.35, 0);
    tower(-13.5, -17, 9, 13, -0.6, 0.5, 2);
    tower(-15, -58, 11, 14, -2, 0.8, 0);
    tower(17, -9, 13, 20, -3.4, 0.55, 2);
    tower(40, -56, 18, 16, 24, 0.7, 1);
    tower(18, -36, 10, 13, -1.5, 0.2, 0);
    c.trees.push({ x: -13, y: -0.6, z: -20, s: 1.15, rot: 1 });
    c.trees.push({ x: -14, y: -2, z: -56, s: 1.2, rot: 3 });
    c.trees.push({ x: 18, y: -1.5, z: -37, s: 1.1, rot: 4 });
    c.billboards.push({ x: -19.5, y: 10.5, z: -29, w: 12.6, h: 17.5, rotY: 0.66, art: 0 });
    c.billboards.push({ x: 24, y: 11.5, z: -41, w: 11.5, h: 16, rotY: -0.5, art: 1 });
  }
}
