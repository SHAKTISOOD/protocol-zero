/** The reference mood, shared by the city, the lineup and the enemy portraits. */
import * as THREE from 'three';

export const LIGHTS = {
  rim: { color: '#28a8ff', intensity: 3.3, pos: [-34, 30, -46] },
  fill: { color: '#f02fd0', intensity: 2.8, pos: [38, 22, -40] },
  key: { color: '#d6e0ff', intensity: 3.4, pos: [-10, 42, 40] },
  sky: { up: '#4a63c4', down: '#3a1150', intensity: 0.95 },
} as const;

/** Reflections for metal and wet decks, built from a few neon panels instead of a photo. */
export function neonEnvironment(gl: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.012, 0.018, 0.045);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mats: THREE.Material[] = [];
  const panel = (x: number, y: number, z: number, sx: number, sy: number, sz: number, r: number, g: number, b: number) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
    mats.push(m);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    room.add(mesh);
  };
  // Behind-left cyan, behind-right magenta, soft overhead key, thin front strips for speculars.
  panel(-9, 4, -9, 5, 9, 0.2, 0.6, 5.5, 9);
  panel(9, 4, -8, 5, 9, 0.2, 9, 0.5, 6);
  panel(0, 6, -14, 0.7, 14, 0.2, 5, 9, 14);
  panel(0, 13, 2, 9, 0.2, 6, 2.4, 2.8, 4);
  panel(-9, 3, 7, 0.5, 8, 0.5, 5, 7, 11);
  panel(8, 3.5, 8, 0.5, 7, 0.5, 8, 5, 9);
  panel(-2.5, 6, 12, 6, 1.1, 0.3, 4, 4.6, 6.5);
  panel(4, 1.5, 13, 0.6, 4, 0.3, 3, 3.4, 5);
  panel(-12, 1, 1, 0.3, 1, 9, 5, 0.3, 4);
  panel(12, 1.5, 2, 0.3, 1, 9, 0.4, 5, 7);
  panel(0, -9, 0, 30, 0.2, 30, 0.08, 0.05, 0.2);
  const pm = new THREE.PMREMGenerator(gl);
  const env = pm.fromScene(room, 0.02);
  pm.dispose();
  geo.dispose();
  mats.forEach((m) => m.dispose());
  return env;
}

export function addLights(scene: THREE.Object3D, k = 1) {
  const mk = (l: { color: string; intensity: number; pos: readonly [number, number, number] }) => {
    const d = new THREE.DirectionalLight(l.color, l.intensity * k);
    d.position.set(...l.pos);
    scene.add(d);
  };
  mk(LIGHTS.rim); mk(LIGHTS.fill); mk(LIGHTS.key);
  scene.add(new THREE.HemisphereLight(LIGHTS.sky.up, LIGHTS.sky.down, LIGHTS.sky.intensity * k));
}
