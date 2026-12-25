/** Procedural models. Each is one merged geometry with vertex colours plus an `aGlow` emissive weight. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type V3 = readonly [number, number, number];
export interface Part { g: THREE.BufferGeometry; p?: V3; r?: V3; s?: V3; c: string; glow?: number; /** Surface: 1 cloth, 2 skin, 3 ceramic. Default metal. */ m?: 1 | 2 | 3 }

export const box = (w: number, h: number, d: number, bevel = 0.18) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * bevel);
export const cyl = (r0: number, r1: number, h: number, seg = 14) => new THREE.CylinderGeometry(r0, r1, h, seg);
export const HP = Math.PI / 2;

export function build(parts: Part[]): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  const list = parts.map(({ g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], c, glow = 0, m: kind = 0 }) => {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
    geo.clearGroups();
    m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...s));
    geo.applyMatrix4(m);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    col.set(c);
    for (let i = 0; i < n; i++) { colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(kind ? -kind : glow), 1));
    return geo;
  });
  return mergeGeometries(list);
}

/** Metallic material whose glow comes from vertex data. `front` squeezes depth so arms never clip walls. */
export function glowMaterial(front = false, roughness = 0.3, rim = 0) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.88, roughness, envMapIntensity: 1.25 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvGlow = aGlow;\n${
        front ? 'gl_Position.z = (gl_Position.z / gl_Position.w * 0.04 - 0.95) * gl_Position.w;' : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vColor.rgb * max(vGlow, 0.);
${rim ? `float pzR = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6);
totalEmissiveRadiance += mix(vec3(.35,.12,.9), vec3(.08,.5,.95), clamp(normal.x * .5 + .5, 0., 1.)) * pzR * ${rim.toFixed(2)};` : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (vGlow < -2.5) { metalnessFactor = .12; roughnessFactor = .24; }
else if (vGlow < -1.5) { metalnessFactor = 0.; roughnessFactor = .62; }
else if (vGlow < -.5) { metalnessFactor = .05; roughnessFactor = .78; }`);
  };
  mat.customProgramCacheKey = () => `glow-${front}-${rim}`;
  return mat;
}

export function buildShip(): THREE.BufferGeometry {
  return build([
    { g: box(2, 0.9, 5, 0.3), c: '#141724' },
    { g: box(1.2, 0.6, 2, 0.3), p: [0, 0.6, 0.6], c: '#1d2233' },
    { g: box(6, 0.18, 1.6), p: [0, 0.1, -0.6], c: '#171b29' },
    { g: box(1.1, 0.7, 2.4, 0.3), p: [-3, 0.1, -0.6], c: '#141724' },
    { g: box(1.1, 0.7, 2.4, 0.3), p: [3, 0.1, -0.6], c: '#141724' },
    { g: box(0.8, 0.4, 0.1), p: [-3, 0.1, -1.85], c: '#ff007f', glow: 5 },
    { g: box(0.8, 0.4, 0.1), p: [3, 0.1, -1.85], c: '#ff007f', glow: 5 },
    { g: box(1.4, 0.22, 0.1), p: [0, 0, 2.52], c: '#ff1f3d', glow: 5 },
    { g: box(5.4, 0.05, 0.08), p: [0, 0.22, 0.22], c: '#00f0ff', glow: 3 },
  ]);
}

export function buildTree(): { trunk: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {
  const trunk: Part[] = [
    { g: box(4.4, 0.7, 4.4, 0.08), p: [0, 0.35, 0], c: '#161a26' },
    { g: box(4.5, 0.08, 4.5), p: [0, 0.72, 0], c: '#ff007f', glow: 1.2 },
    { g: cyl(0.14, 0.26, 2.2, 7), p: [0.05, 1.7, 0], r: [0, 0, -0.1], c: '#1d1420' },
  ];
  const leaves: Part[] = [];
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    trunk.push({ g: cyl(0.04, 0.1, 1.8, 5), p: [Math.cos(a) * 0.65, 3.1, Math.sin(a) * 0.65], r: [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8], c: '#1d1420' });
  }
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.283;
    const v = rnd();
    const rad = Math.sqrt(rnd()) * 2.5;
    const y = 3.4 + (1 - rad / 2.6) * 1.5 * v + v * 0.4;
    const sz = 0.16 + rnd() * 0.3;
    leaves.push({
      g: new THREE.TetrahedronGeometry(sz, 0), p: [Math.cos(a) * rad, y, Math.sin(a) * rad], r: [rnd() * 6, rnd() * 6, 0],
      c: ['#ff2a8f', '#d4127a', '#ff6ab4', '#9c0f66'][Math.floor(rnd() * 4)], glow: 0.55 + rnd() * 0.7,
    });
  }
  return { trunk: build(trunk), leaves: build(leaves) };
}
