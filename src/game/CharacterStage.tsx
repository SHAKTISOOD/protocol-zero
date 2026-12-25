import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../store/gameStore';
import { CHARACTER_IDS, type CharacterId } from './characters';
import { figure, SCALE } from './figures';
import { photographEnemies } from './figures/portraits';
import { stand } from './figures/poses';
import { Figure } from './figures/sculpt';
import { plates } from './stage';

/** Lineup marks, left to right as on the character sheet. The runner stands a step in front. */
const SPOTS = [[-1.86, -4.95, 0.2], [-1.03, -4.7, 0.12], [0, -3.95, -0.03], [1.08, -4.8, -0.1], [1.95, -4.9, -0.2]] as const;
const HERO_Z = -4.4;
const PEDESTAL = 0.07;
/** Signature colours: outer light, then inner accent. */
const GLOW: Record<CharacterId, readonly [string, string]> = {
  runner: ['#00e5ff', '#ff00a8'], shadow: ['#8a1aff', '#b026ff'], zenith: ['#ff00d4', '#ff00a8'], vex: ['#ff7a00', '#ff9900'], nexus: ['#00e5ff', '#9defff'],
};

/** Low octagonal plinth with crisp light rings. */
function pedestal(id: CharacterId, r: number) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, PEDESTAL, 8), new THREE.MeshStandardMaterial({ color: '#10131d', metalness: 0.85, roughness: 0.28, flatShading: true }));
  base.position.y = PEDESTAL / 2;
  base.rotation.y = Math.PI / 8;
  g.add(base);
  const mats = GLOW[id].map((c, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i ? 1.7 : 2.3), toneMapped: false }));
  const ring = (inner: number, outer: number, y: number, seg: number, m: THREE.Material) => {
    const q = new THREE.Mesh(new THREE.RingGeometry(inner, outer, seg, 1), m);
    q.rotation.set(-Math.PI / 2, 0, Math.PI / 8);
    q.position.y = y;
    g.add(q);
  };
  ring(r * 0.93, r * 0.965, PEDESTAL + 0.002, 8, mats[0]);
  ring(r * 0.8, r * 0.812, PEDESTAL + 0.002, 48, mats[1]);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.045, r * 1.05, 0.012, 8, 1, true), mats[0]);
  band.position.y = 0.022;
  band.rotation.y = Math.PI / 8;
  g.add(band);
  // Light spilling over the wet deck around the base.
  const spill = new THREE.Mesh(new THREE.CircleGeometry(r * 2.3, 40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { c: { value: new THREE.Color(GLOW[id][0]) }, k: { value: 1 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 u; void main(){ float r = length(u); gl_FragColor = vec4(c * k * .5 * pow(max(0., 1. - r), 2.) * smoothstep(.3, .46, r), 1.); }',
  }));
  spill.rotation.x = -Math.PI / 2;
  spill.position.y = 0.012;
  g.add(spill);
  return { g, mats, spill: spill.material };
}

/**
 * Dark wet deck (roughness 0.18, metalness 0.85). Draw order does the work: after the city, the first plane clears
 * colour and depth to an empty well, the mirrored figures draw into it, the real cast stands over them, and the
 * second plane lays the glossy film on top and restores depth. Far cheaper than rendering the city twice.
 */
function wetFloor(): THREE.Object3D[] {
  const geo = new THREE.PlaneGeometry(7.7, 13);
  const place = (m: THREE.Mesh, y: number, order: number) => { m.rotation.x = -Math.PI / 2; m.position.set(0, y, -5.2); m.renderOrder = order; return m; };
  const well = place(new THREE.Mesh(geo, new THREE.ShaderMaterial({
    depthFunc: THREE.AlwaysDepth,
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(.006, .008, .018, 1.); gl_FragDepth = 1.; }',
  })), 0.006, 1);
  const film = place(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: '#0d1222', roughness: 0.18, metalness: 0.85, transparent: true, opacity: 0.34, envMapIntensity: 1.1,
  })), 0.009, -5);
  // A dusk veil separates the cast from the bright city.
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: '#070a1c', transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
  veil.position.set(0, 10, -11.6);
  veil.renderOrder = 1;
  return [well, film, veil];
}

/** Menu-only stage: the chosen character on the home screen, the full lineup on the character screen. */
export function CharacterStage() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const sys = useMemo(() => {
    const root = new THREE.Group();
    const add = (id: CharacterId) => {
      const fig = new Figure(figure(id, useGame.getState().touch));
      fig.root.scale.setScalar(SCALE[id]);
      const ped = pedestal(id, id === 'vex' ? 0.5 : 0.42);
      const group = new THREE.Group();
      fig.root.position.y = PEDESTAL;
      group.add(fig.root, ped.g);
      root.add(group);
      const mirror = fig.reflection();
      mirror.renderOrder = 2;
      fig.mesh.renderOrder = 3;
      ped.g.traverse((o) => { o.renderOrder = 3; });
      root.add(mirror);
      return { id, fig, ped, group, mirror };
    };
    // Members are sculpted one per frame, chosen character first, so the menu appears at once.
    const cast = new Map<CharacterId, ReturnType<typeof add>>();
    const recruit = (first: CharacterId) => {
      const next = cast.has(first) ? CHARACTER_IDS.find((id) => !cast.has(id)) : first;
      if (next) cast.set(next, add(next));
    };
    root.add(...wetFloor());
    return { root, cast, recruit, v: new THREE.Vector3(), art: false };
  }, []);
  useEffect(() => () => {
    for (const c of sys.cast.values()) {
      c.fig.dispose();
      (c.mirror.material as THREE.Material).dispose();
      c.ped.g.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
    }
  }, [sys]);

  useFrame(({ camera, clock, size }) => {
    const { phase, menuView, character } = useGame.getState();
    const on = phase === 'menu';
    sys.root.visible = on;
    if (!on) return;
    const t = clock.elapsedTime;
    const lineup = menuView === 'characters';
    if (lineup && !sys.art) {
      sys.art = true;
      useGame.setState({ enemyArt: photographEnemies(gl, scene.environment) });
    }
    const project = (key: string, x: number, y: number, z: number) => {
      const el = plates.get(key);
      if (!el) return;
      sys.v.set(x, y, z).project(camera);
      el.style.transform = `translate(-50%, 0) translate(${((sys.v.x + 1) / 2 * size.width).toFixed(1)}px, ${((1 - sys.v.y) / 2 * size.height).toFixed(1)}px)`;
    };
    sys.recruit(character);
    CHARACTER_IDS.forEach((id, i) => {
      const c = sys.cast.get(id);
      if (!c) return;
      const chosen = c.id === character;
      c.group.visible = c.mirror.visible = lineup || chosen;
      if (!c.group.visible) return;
      if (lineup) { c.group.position.set(SPOTS[i][0], 0, SPOTS[i][1]); c.fig.root.rotation.y = SPOTS[i][2]; } else { c.group.position.set(0, 0, HERO_Z); c.fig.root.rotation.y = -0.2 + Math.sin(t * 0.35) * 0.2; }
      stand(c.fig, c.id, t, true);
      // The selected plinth breathes brighter.
      const k = chosen ? 1.12 + Math.sin(t * 3) * 0.16 : 0.72;
      c.ped.mats.forEach((m, j) => m.color.set(GLOW[c.id][j]).multiplyScalar((j ? 1.7 : 2.3) * k));
      c.ped.spill.uniforms.k.value = k;
      if (lineup) project(c.id, SPOTS[i][0], i === 2 ? 0.03 : 0.2, SPOTS[i][1] + 0.42);
      else if (chosen) project('hero', 0, 0.02, HERO_Z + 0.44);
    });
  }, -1);
  return <primitive object={sys.root} />;
}
