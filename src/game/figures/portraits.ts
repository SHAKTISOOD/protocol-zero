/** Photographs each enemy once, off screen, for the ENEMIES panel. */
import * as THREE from 'three';
import { ENEMY_SHEET } from '../characters';
import { drone, figure } from './index';
import { addLights } from './lighting';
import { fight, ground, run, type Brute } from './poses';
import { characterMaterial, Figure } from './sculpt';

export function buildDroneMesh(mat: THREE.Material): THREE.Group {
  const d = drone();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(d.body, mat));
  d.mounts.forEach((m, i) => {
    const r = new THREE.Mesh(d.rotor, mat);
    r.position.set(m.x, m.y, m.z);
    r.rotation.set((m.rx * Math.PI) / 180, i * 0.9, (m.rz * Math.PI) / 180, 'XZY');
    g.add(r);
  });
  return g;
}

export function photographEnemies(gl: THREE.WebGLRenderer, env: THREE.Texture | null): Record<string, string> {
  const W = 424, H = 300;
  const target = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 50);
  const out: Record<string, string> = {};
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')!] as const; };
  const [raw, rg] = mk();
  const [canvas, g] = mk();
  const px = new Uint16Array(W * H * 4);
  const prev = gl.getRenderTarget();
  const color = gl.getClearColor(new THREE.Color());
  const alpha = gl.getClearAlpha();
  const lin = (v: number) => { const c = THREE.DataUtils.fromHalfFloat(v) * 1.25; return 255 * Math.pow(c / (1 + c * 0.22), 1 / 2.2); };
  for (const { type } of ENEMY_SHEET) {
    const scene = new THREE.Scene();
    scene.environment = env;
    addLights(scene, 1.15);
    const front = new THREE.DirectionalLight('#ff8a90', 1.4);
    front.position.set(4, 1, 6);
    scene.add(front);
    let fig: Figure | null = null;
    let mat: THREE.Material | null = null;
    if (type === 'drone') {
      mat = characterMaterial(false);
      const m = buildDroneMesh(mat);
      m.rotation.set(0.24, -0.42, 0.05);
      scene.add(m);
      cam.position.set(0, 0.25, 4.1);
      cam.lookAt(0, 0.05, 0);
    } else {
      fig = new Figure(figure(type));
      run(fig, 0, 0, 0.03, type === 'hunter' ? 0.06 : 0.16);
      fight(fig, type as Brute, 0, 0);
      ground(fig);
      fig.root.rotation.y = type === 'hunter' ? 0.5 : -0.24;
      scene.add(fig.root);
      const [y, d] = type === 'titan' ? [1.12, 4.3] : type === 'hunter' ? [1.12, 4.7] : [1.25, 3.7];
      cam.position.set(type === 'hunter' ? 0.12 : 0, y, d);
      cam.lookAt(type === 'hunter' ? 0.12 : 0, y - 0.03, 0);
    }
    gl.setRenderTarget(target);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, cam);
    gl.readRenderTargetPixels(target, 0, 0, W, H, px);
    const img = rg.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = ((H - 1 - y) * W + x) * 4;
      const b = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) img.data[b + k] = lin(px[a + k]);
      img.data[b + 3] = 255 * THREE.DataUtils.fromHalfFloat(px[a + 3]);
    }
    rg.putImageData(img, 0, 0);
    // Cheap bloom: a blurred, brightened copy added on top.
    g.globalCompositeOperation = 'copy';
    g.filter = 'none';
    g.drawImage(raw, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.filter = 'blur(9px) brightness(0.8) contrast(1.5)';
    g.drawImage(raw, 0, 0);
    g.filter = 'none';
    out[type] = canvas.toDataURL();
    fig?.dispose();
    mat?.dispose();
  }
  gl.setRenderTarget(prev);
  gl.setClearColor(color, alpha);
  target.dispose();
  return out;
}
