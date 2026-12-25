/** Pooled effects: voxel debris, floating score text and energy bursts. All state is preallocated. */
export const MAX_VOXELS = 720;
export const MAX_TEXTS = 12;
export const MAX_BURSTS = 12;

export const vox = {
  p: new Float32Array(MAX_VOXELS * 3),
  v: new Float32Array(MAX_VOXELS * 3),
  r: new Float32Array(MAX_VOXELS * 3),
  c: new Float32Array(MAX_VOXELS * 3),
  floor: new Float32Array(MAX_VOXELS),
  life: new Float32Array(MAX_VOXELS),
  size: new Float32Array(MAX_VOXELS),
  head: 0,
  colorsDirty: false,
};

type RGB = readonly [number, number, number];
const DARK: RGB = [0.05, 0.06, 0.1];

export function burstVoxels(x: number, y: number, z: number, h: number, floor: number, glow: RGB, count: number, vx: number, vz: number) {
  for (let n = 0; n < count; n++) {
    const i = vox.head;
    vox.head = (vox.head + 1) % MAX_VOXELS;
    const j = i * 3;
    const a = Math.random() * Math.PI * 2;
    const rad = Math.random() * 0.45;
    vox.p[j] = x + Math.cos(a) * rad;
    vox.p[j + 1] = y + Math.random() * h;
    vox.p[j + 2] = z + Math.sin(a) * rad;
    const out = 2 + Math.random() * 7;
    vox.v[j] = Math.cos(a) * out + vx;
    vox.v[j + 1] = 2 + Math.random() * 8;
    vox.v[j + 2] = Math.sin(a) * out + vz;
    vox.r[j] = Math.random() * 6;
    vox.r[j + 1] = Math.random() * 6;
    vox.r[j + 2] = (Math.random() - 0.5) * 14;
    const col = n % 3 === 0 ? DARK : glow;
    const k = n % 3 === 0 ? 1 : 0.8 + Math.random();
    vox.c[j] = col[0] * k;
    vox.c[j + 1] = col[1] * k;
    vox.c[j + 2] = col[2] * k;
    vox.floor[i] = floor;
    vox.life[i] = 1.3 + Math.random() * 0.9;
    vox.size[i] = 0.07 + Math.random() * 0.15;
  }
  vox.colorsDirty = true;
}

export function stepVoxels(dt: number) {
  const { p, v, r, life, floor, size } = vox;
  for (let i = 0; i < MAX_VOXELS; i++) {
    if (life[i] <= 0) continue;
    life[i] -= dt;
    const j = i * 3;
    v[j + 1] -= 24 * dt;
    p[j] += v[j] * dt;
    p[j + 1] += v[j + 1] * dt;
    p[j + 2] += v[j + 2] * dt;
    r[j] += r[j + 2] * dt;
    const ground = floor[i] + size[i] * 0.5;
    if (p[j + 1] < ground && v[j + 1] < 0 && p[j + 1] > ground - 1.5) {
      p[j + 1] = ground;
      v[j + 1] *= -0.45;
      v[j] *= 0.7;
      v[j + 2] *= 0.7;
      r[j + 2] *= 0.6;
    }
  }
}

export const texts = Array.from({ length: MAX_TEXTS }, () => ({ x: 0, y: 0, z: 0, life: 0, text: '', color: '#fff', dirty: false }));
let textHead = 0;
export function popText(x: number, y: number, z: number, text: string, color: string) {
  const t = texts[textHead];
  textHead = (textHead + 1) % MAX_TEXTS;
  t.x = x; t.y = y; t.z = z; t.life = 0.9; t.text = text; t.color = color; t.dirty = true;
}

export const bursts = Array.from({ length: MAX_BURSTS }, () => ({ x: 0, y: 0, z: 0, life: 0, max: 1, size: 1, r: 0, g: 1, b: 1 }));
let burstHead = 0;
export function energyBurst(x: number, y: number, z: number, size: number, r: number, g: number, b: number, life = 0.4) {
  const e = bursts[burstHead];
  burstHead = (burstHead + 1) % MAX_BURSTS;
  e.x = x; e.y = y; e.z = z; e.size = size; e.r = r; e.g = g; e.b = b; e.life = e.max = life;
}

export function clearFx() {
  vox.life.fill(0);
  for (const t of texts) t.life = 0;
  for (const b of bursts) b.life = 0;
}
