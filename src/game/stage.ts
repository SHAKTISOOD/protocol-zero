/** Menu camera and the nameplate elements that follow characters on screen. */
import type { PerspectiveCamera } from 'three';

export const plates = new Map<string, HTMLElement>();
export const plateRef = (key: string) => (el: HTMLElement | null) => { if (el) plates.set(key, el); else plates.delete(key); };

const cur = { x: 0, y: 1, z: 0, pitch: 0, set: false };
export const resetMenuCamera = () => { cur.set = false; };

export function menuCamera(cam: PerspectiveCamera, view: 'home' | 'characters', t: number, dt: number) {
  const narrow = Math.max(1, 1.62 / cam.aspect);
  const lineup = view === 'characters';
  // The lineup leaves room for the enemies panel on the right; home puts the runner right of the menu.
  const dist = (lineup ? 5.8 : 4.6) * narrow;
  const z = (lineup ? -4.9 : -4.4) + dist;
  const half = Math.tan((34 * Math.PI) / 360) * dist * cam.aspect;
  const x = lineup ? half * 0.15 : cam.aspect < 1.1 ? 0 : -half * 0.44;
  const y = lineup ? 0.98 : 0.86;
  const pitch = lineup ? 0.004 : 0.02;
  const k = cur.set ? 1 - Math.exp(-dt * 5) : 1;
  cur.set = true;
  cur.x += (x - cur.x) * k;
  cur.y += (y - cur.y) * k;
  cur.z += (z - cur.z) * k;
  cur.pitch += (pitch - cur.pitch) * k;
  cam.position.set(cur.x + Math.sin(t * 0.3) * 0.03, cur.y + Math.sin(t * 0.5) * 0.012, cur.z);
  cam.rotation.order = 'YXZ';
  cam.rotation.set(cur.pitch, 0, 0);
  if (cam.fov !== 34) { cam.fov = 34; cam.updateProjectionMatrix(); }
  cam.updateMatrixWorld();
}
