import * as THREE from 'three';
import { clamp, mulberry32, smooth } from '@/utils/math';

/**
 * Textures générées par le code, répétables sans raccord. Rien à télécharger,
 * aucun droit d'auteur, et la résolution s'adapte au réglage graphique.
 */
export type TextureId = 'concrete' | 'asphalt' | 'dirt' | 'plaster' | 'brick' | 'corrugated' | 'steel' | 'wood' | 'panel' | 'fabric';

type Texel = [r: number, g: number, b: number, h: number];

/** Bruit de valeur périodique sur une grille `n`×`n`. */
function noise(seed: number) {
  const rng = mulberry32(seed);
  const lat = Float32Array.from({ length: 4096 }, rng);
  return (u: number, v: number, n: number) => {
    const x = u * n;
    const y = v * n;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = smooth(x - i);
    const fy = smooth(y - j);
    const at = (a: number, b: number) => lat[(((a % n) + n) % n) * 61 + (((b % n) + n) % n) * 131 + n * 7 & 4095];
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
    const bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
    return top + (bot - top) * fy;
  };
}

function painter(id: TextureId): { size: number; roughness: number; metalness: number; bump: number; at: (u: number, v: number) => Texel } {
  const n = noise(id.length * 977 + id.charCodeAt(0) * 31);
  const fbm = (u: number, v: number, base: number, oct: number) => {
    let a = 0.5;
    let s = 0;
    let t = 0;
    for (let k = 0; k < oct; k++) {
      s += a * n(u, v, base << k);
      t += a;
      a *= 0.5;
    }
    return s / t;
  };
  const grey = (l: number, h: number, warm = 0): Texel => [l * (1 + warm), l, l * (1 - warm), h];
  const edge = (t: number, w: number) => Math.min(t, 1 - t) < w;

  switch (id) {
    case 'concrete':
      return { size: 3, roughness: 0.92, metalness: 0, bump: 1.1, at: (u, v) => {
        const big = fbm(u, v, 3, 4);
        const fine = n(u, v, 200);
        const joint = edge(u, 0.004) || edge(v, 0.004);
        const pit = n(u, v, 90) > 0.93 ? 0.16 : 0;
        const l = 0.66 + (big - 0.5) * 0.34 + (fine - 0.5) * 0.09 - pit;
        return grey(joint ? l * 0.55 : l, joint ? 0 : 0.7 + fine * 0.12 - pit * 1.6, 0.015);
      } };
    case 'asphalt':
      return { size: 4, roughness: 0.95, metalness: 0, bump: 1.6, at: (u, v) => {
        const g = n(u, v, 230);
        const big = fbm(u, v, 3, 4);
        const crack = Math.abs(fbm(u, v, 5, 5) - 0.5) < 0.006 ? 1 : 0;
        const l = 0.3 + (g - 0.5) * 0.16 + (big - 0.5) * 0.16;
        return grey(crack ? l * 0.5 : l, crack ? 0 : 0.5 + g * 0.4);
      } };
    case 'dirt':
      return { size: 6, roughness: 1, metalness: 0, bump: 2, at: (u, v) => {
        const big = fbm(u, v, 3, 6);
        const stone = n(u, v, 120);
        const l = 0.42 + (big - 0.5) * 0.5 + (stone > 0.86 ? 0.14 : 0) + (n(u, v, 250) - 0.5) * 0.12;
        return [l * 1.18, l * 1.08, l * 0.93, big * 0.6 + (stone > 0.86 ? 0.4 : 0)];
      } };
    case 'plaster':
      return { size: 4, roughness: 0.93, metalness: 0, bump: 0.8, at: (u, v) => {
        const big = fbm(u, v, 2, 5);
        const drip = fbm(u, v * 0.25, 24, 2);
        const chip = big > 0.68 ? 0.2 : 0;
        const l = 0.8 + (big - 0.5) * 0.2 - Math.max(0, drip - 0.62) * 0.5 - chip;
        return grey(l, 0.6 + n(u, v, 180) * 0.12 - chip, 0.02);
      } };
    case 'brick':
      return { size: 1.6, roughness: 0.95, metalness: 0, bump: 2.2, at: (u, v) => {
        const rows = 16;
        const cols = 6;
        const r = Math.floor(v * rows);
        const x = u * cols + (r % 2) * 0.5;
        const fx = x - Math.floor(x);
        const fy = v * rows - r;
        const mortar = edge(fx, 0.035) || edge(fy, 0.1);
        const id2 = n(((Math.floor(x) % cols) + 0.5) / cols, (r + 0.5) / rows, 32);
        const g = n(u, v, 160);
        if (mortar) return grey(0.52 + g * 0.1, 0);
        const l = 0.62 + id2 * 0.3 + (g - 0.5) * 0.12;
        return [l * 0.86, l * 0.62, l * 0.54, 0.75 + g * 0.2];
      } };
    case 'corrugated':
      return { size: 1.2, roughness: 0.62, metalness: 0.25, bump: 5, at: (u, v) => {
        const p = (u * 5) % 1;
        const h = clamp(Math.min(p, 1 - p) * 5 - 0.6, 0, 1);
        const rust = fbm(u, v, 4, 5);
        const l = 0.78 + (rust - 0.5) * 0.14 - (1 - h) * 0.12;
        return rust > 0.69 ? [l * 0.72, l * 0.5, l * 0.38, h] : grey(l, h);
      } };
    case 'steel':
      return { size: 2, roughness: 0.48, metalness: 0.7, bump: 1, at: (u, v) => {
        const b = n(u, v * 0.05, 240);
        const big = fbm(u, v, 3, 4);
        const seam = edge(u, 0.005) || edge(v, 0.005);
        const l = 0.62 + (b - 0.5) * 0.1 + (big - 0.5) * 0.2;
        return grey(seam ? l * 0.5 : l, seam ? 0 : 0.6);
      } };
    case 'wood':
      return { size: 2.4, roughness: 0.85, metalness: 0, bump: 1.2, at: (u, v) => {
        const seam = edge(u * 2 % 1, 0.006) || edge(v, 0.003);
        const warp = fbm(u, v, 3, 3);
        const grain = n(u * 1 + warp * 0.05, v * 0.12, 160);
        const l = 0.66 + (grain - 0.5) * 0.22 + (warp - 0.5) * 0.18;
        return seam ? [l * 0.45, l * 0.38, l * 0.3, 0] : [l * 1.12, l * 1.0, l * 0.82, 0.5 + grain * 0.2];
      } };
    case 'panel':
      return { size: 2, roughness: 0.75, metalness: 0.05, bump: 1.4, at: (u, v) => {
        const seam = edge(u * 2 % 1, 0.008) || edge(v * 2 % 1, 0.008);
        const dx = Math.abs((u * 2 % 1) - 0.5);
        const dy = Math.abs((v * 2 % 1) - 0.5);
        const bolt = Math.hypot(dx - 0.44, dy - 0.44) < 0.018;
        const l = 0.72 + (fbm(u, v, 3, 4) - 0.5) * 0.18 + (n(u, v, 220) - 0.5) * 0.04;
        return grey(seam ? l * 0.45 : bolt ? l * 0.6 : l, seam ? 0 : bolt ? 1 : 0.6);
      } };
    case 'fabric':
      return { size: 0.6, roughness: 1, metalness: 0, bump: 1.5, at: (u, v) => {
        const w = (Math.sin(u * 402) + Math.sin(v * 402)) * 0.05;
        const l = 0.7 + w + (fbm(u, v, 4, 4) - 0.5) * 0.3;
        return grey(l, 0.5 + w * 3, 0.03);
      } };
  }
}

export interface SurfaceTexture {
  map: THREE.Texture;
  normalMap: THREE.Texture | null;
  size: number;
  roughness: number;
  metalness: number;
}

export function makeSurface(id: TextureId, res: number, normals: boolean, anisotropy: number): SurfaceTexture {
  const p = painter(id);
  const rgba = new Uint8Array(res * res * 4);
  const height = new Float32Array(res * res);
  for (let y = 0; y < res; y++)
    for (let x = 0; x < res; x++) {
      const [r, g, b, h] = p.at(x / res, y / res);
      const i = y * res + x;
      rgba[i * 4] = clamp(r, 0, 1) * 255;
      rgba[i * 4 + 1] = clamp(g, 0, 1) * 255;
      rgba[i * 4 + 2] = clamp(b, 0, 1) * 255;
      rgba[i * 4 + 3] = 255;
      height[i] = h;
    }
  const finish = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, res, res);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  let normalMap: THREE.Texture | null = null;
  if (normals) {
    const nrm = new Uint8Array(res * res * 4);
    const k = p.bump * (res / 512);
    for (let y = 0; y < res; y++)
      for (let x = 0; x < res; x++) {
        const at = (a: number, b: number) => height[((b + res) % res) * res + ((a + res) % res)];
        const dx = (at(x - 1, y) - at(x + 1, y)) * k;
        const dy = (at(x, y - 1) - at(x, y + 1)) * k;
        const l = 1 / Math.hypot(dx, dy, 1);
        const i = (y * res + x) * 4;
        nrm[i] = (dx * l * 0.5 + 0.5) * 255;
        nrm[i + 1] = (dy * l * 0.5 + 0.5) * 255;
        nrm[i + 2] = (l * 0.5 + 0.5) * 255;
        nrm[i + 3] = 255;
      }
    normalMap = finish(nrm, false);
  }
  return { map: finish(rgba, true), normalMap, size: p.size, roughness: p.roughness, metalness: p.metalness };
}
