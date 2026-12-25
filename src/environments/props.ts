import * as THREE from 'three';
import type { EnvBuilder } from './EnvBuilder';

const extrude = (pts: [number, number][], depth: number, bevel = 0) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
};

/** Conteneur maritime : tôle, cadre et portes. */
export function container(b: EnvBuilder, x: number, y: number, z: number, rot: number, tint: string, len = 6) {
  const w = 2.4;
  const h = 2.6;
  b.box('corrugated', x, y, z, w, h, len, { rot, tint });
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  const dark = new THREE.Color(tint).multiplyScalar(0.55);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [px, pz] = at(sx * (w / 2 - 0.05), sz * (len / 2 - 0.05));
      b.box('paint', px, y, pz, 0.16, h + 0.02, 0.16, { rot, tint: dark, collide: false });
    }
    for (const yy of [0, h - 0.12]) {
      const [px, pz] = at(sx * (w / 2), 0);
      b.box('paint', px, y + yy, pz, 0.08, 0.14, len, { rot, tint: dark, collide: false });
    }
  }
  for (const sz of [-1, 1]) {
    for (const yy of [0, h - 0.12]) {
      const [px, pz] = at(0, sz * (len / 2));
      b.box('paint', px, y + yy, pz, w, 0.14, 0.08, { rot, tint: dark, collide: false });
    }
  }
  for (const lx of [-0.75, -0.3, 0.3, 0.75]) {
    const [px, pz] = at(lx, len / 2 + 0.05);
    b.box('steel', px, y + 0.12, pz, 0.045, h - 0.24, 0.045, { rot, tint: '#9aa0a4', collide: false });
  }
}

/** Glissière en béton. */
export function jersey(b: EnvBuilder, x: number, z: number, rot = 0, len = 2.4, tint = '#cfcdc6') {
  b.mesh('concrete', extrude([[-0.32, 0], [0.32, 0], [0.32, 0.12], [0.14, 0.42], [0.1, 1.02], [-0.1, 1.02], [-0.14, 0.42], [-0.32, 0.12]], len), b.place(x, 0, z, rot), tint);
  b.world.add(x, 0.51, z, 0.42, 1.02, len, rot);
}

export function crate(b: EnvBuilder, x: number, y: number, z: number, s: number, rot = 0, tint = '#b8a07a') {
  b.box('wood', x, y, z, s, s, s, { rot, tint });
  const c = Math.cos(rot);
  const n = Math.sin(rot);
  const t = 0.07 * s;
  const dark = new THREE.Color(tint).multiplyScalar(0.62);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const ax = (lx * s) / 2;
    const az = (lz * s) / 2;
    b.box('wood', x + ax * c + az * n, y, z - ax * n + az * c, t * 1.6, s + 0.01, t * 1.6, { rot, tint: dark, collide: false });
  }
  for (const yy of [0, s - t * 1.5]) {
    b.box('wood', x, y + yy, z, s + 0.05, t * 1.5, s + 0.05, { rot, tint: dark, collide: false });
  }
}

export function barrel(b: EnvBuilder, x: number, z: number, tint = '#5b2b25', y = 0) {
  b.cylinder('paint', x, y, z, 0.29, 0.88, tint);
  for (const h of [0.02, 0.29, 0.58, 0.85]) b.mesh('paint', new THREE.TorusGeometry(0.292, 0.014, 6, 18), b.place(x, y + h, z, 0, Math.PI / 2), new THREE.Color(tint).multiplyScalar(0.8));
}

export function tires(b: EnvBuilder, x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) b.mesh('paint', new THREE.TorusGeometry(0.29, 0.115, 8, 18), b.place(x + Math.sin(i * 9) * 0.03, 0.115 + i * 0.22, z + Math.cos(i * 7) * 0.03, 0, Math.PI / 2), '#1b1c1d');
  b.world.add(x, n * 0.11, z, 0.72, n * 0.22, 0.72);
}

export function sandbags(b: EnvBuilder, x: number, z: number, len: number, rows: number, rot = 0) {
  const n = Math.round(len / 0.52);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < n - (r % 2); i++) {
      const l = (i - (n - 1 - (r % 2)) / 2) * 0.52;
      const g = new THREE.SphereGeometry(0.5, 10, 7).scale(0.56, 0.24, 0.36);
      b.mesh('fabric', g, b.place(x + l * c, 0.1 + r * 0.185, z - l * s, rot + Math.sin(i * 5 + r) * 0.08), i % 3 ? '#a3946f' : '#93855f');
    }
  b.world.add(x, rows * 0.095, z, n * 0.52, rows * 0.19 + 0.02, 0.36, rot);
}

/** Berline garée. */
export function car(b: EnvBuilder, x: number, z: number, rot: number, tint: string) {
  const body = extrude([[-2.15, 0.3], [2.15, 0.3], [2.2, 0.62], [2.05, 0.82], [1.05, 0.9], [-1.5, 0.92], [-2.18, 0.86], [-2.22, 0.55]], 1.66, 0.05);
  const cabin = extrude([[-1.62, 0.9], [1.0, 0.9], [0.32, 1.38], [-1.05, 1.42]], 1.4, 0.05);
  const roof = extrude([[-1.12, 1.4], [0.36, 1.36], [0.25, 1.43], [-1.0, 1.47]], 1.36, 0.03);
  const m = b.place(x, 0, z, rot);
  b.mesh('paint', body, m, tint);
  b.mesh('glass', cabin, m, '#20262b');
  b.mesh('paint', roof, m, tint);
  for (const lx of [-1.35, 1.35])
    for (const lz of [-0.8, 0.8]) {
      b.mesh('paint', new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18), m.clone().multiply(b.place(lx, 0.33, lz, 0, Math.PI / 2)), '#161718');
      b.mesh('steel', new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10), m.clone().multiply(b.place(lx, 0.33, lz, 0, Math.PI / 2)), '#9b9fa3');
    }
  for (const lz of [-0.62, 0.62]) {
    b.mesh('glass', new THREE.BoxGeometry(0.06, 0.13, 0.34), m.clone().multiply(b.place(2.2, 0.66, lz)), '#dfe5ea');
    b.mesh('paint', new THREE.BoxGeometry(0.06, 0.12, 0.34), m.clone().multiply(b.place(-2.22, 0.72, lz)), '#7c1614');
  }
  b.world.add(x, 0.48, z, 4.4, 0.92, 1.76, rot);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  b.world.add(x - 0.35 * c, 1.18, z + 0.35 * s, 1.9, 0.52, 1.45, rot);
}

export function lamp(b: EnvBuilder, x: number, z: number, dir: 1 | -1, on: string | null, h = 6) {
  b.cylinder('steel', x, 0, z, 0.07, h, '#4a4f53', true, 10);
  b.box('steel', x + dir * 0.7, h - 0.08, z, 1.5, 0.08, 0.08, { tint: '#4a4f53', collide: false });
  b.box('steel', x + dir * 1.35, h - 0.14, z, 0.6, 0.1, 0.24, { tint: '#3b4043', collide: false });
  if (on) {
    b.box('glow', x + dir * 1.35, h - 0.17, z, 0.5, 0.03, 0.18, { tint: on, collide: false });
    b.light(x + dir * 1.35, h - 0.3, z, on, 2.4, 13);
  }
}

export function pine(b: EnvBuilder, x: number, z: number, h: number, tint: string) {
  b.mesh('paint', new THREE.CylinderGeometry(0.1, 0.16, h * 0.3, 6), b.place(x, h * 0.15, z), '#3d3128');
  for (let i = 0; i < 4; i++) b.mesh('fabric', new THREE.ConeGeometry(h * (0.21 - i * 0.042), h * 0.34, 9), b.place(x, h * (0.3 + i * 0.19), z, i * 1.3 + x), new THREE.Color(tint).multiplyScalar(0.8 + i * 0.12));
}

/** Talus de terre, le long de l'axe z. */
export function berm(b: EnvBuilder, x: number, z: number, len: number, rot = 0, h = 3.4, w = 7) {
  b.mesh('dirt', extrude([[-w / 2, -0.1], [w / 2, -0.1], [w * 0.16, h * 0.92], [-w * 0.1, h]], len), b.place(x, 0, z, rot), '#d2c7ab');
  b.world.add(x, h / 2, z, w * 0.62, h, len, rot);
}

/** Relief lointain : une bande de crêtes noyées dans la brume. */
export function ridges(b: EnvBuilder, radius: number, height: number, tint: string, seed: number) {
  const n = 96;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = Math.sin(a * 5 + seed) * 0.3 + Math.sin(a * 11 + seed * 2) * 0.2 + Math.sin(a * 23 + seed * 3) * 0.12;
    pos.push(Math.cos(a) * radius, -2, Math.sin(a) * radius, Math.cos(a) * (radius + 12), height * (0.62 + k), Math.sin(a) * (radius + 12));
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  b.mesh('fabric', g, new THREE.Matrix4(), tint);
}

/** Barricade d'entraînement en bois, avec fente de tir. */
export function barricade(b: EnvBuilder, x: number, z: number, rot = 0) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const put = (l: number, y: number, w: number, h: number) => b.box('wood', x + l * c, y, z - l * s, w, h, 0.09, { rot, tint: '#c9ae82' });
  put(-0.75, 0, 0.5, 2);
  put(0.75, 0, 0.5, 2);
  put(0, 0, 1, 0.95);
  put(0, 1.55, 1, 0.45);
}
