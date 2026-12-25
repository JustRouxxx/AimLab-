import * as THREE from 'three';
import type { Trajectory } from '@/game-modes/types';
import { createMotion, type Motion } from './trajectories';

/** Proportions de la silhouette (mètres, depuis les pieds). */
export const HUMAN = { height: 1.78, headY: 1.62, headR: 0.135, bodyY: 0.98, bodyHalf: 0.42, bodyR: 0.24 };

/** Une cible : son état de jeu et son objet 3D. Recyclée par le gestionnaire. */
export class Target {
  readonly pos = new THREE.Vector3();
  readonly origin = new THREE.Vector3();
  /** Axe latéral de déplacement (horizontal, perpendiculaire au regard). */
  readonly axis = new THREE.Vector3(1, 0, 0);
  age = 0;
  health = 1;
  maxHealth = 1;
  radius = 0.25;
  flash = 0;
  span = 2;
  trajectory: Trajectory = 'static';
  motion: Motion = createMotion(Math.random);

  constructor(
    readonly shape: 'sphere' | 'human',
    readonly object: THREE.Group,
    readonly material: THREE.MeshStandardMaterial,
  ) {}

  hurt(n: number) {
    this.flash = 1;
    if (this.maxHealth > 0) this.health -= n;
  }

  /**
   * Intersection exacte avec un rayon normalisé.
   * Renvoie la distance, la zone touchée et l'écart au centre (0..1).
   */
  intersect(o: THREE.Vector3, d: THREE.Vector3): { t: number; head: boolean; offset: number } | null {
    if (this.shape === 'sphere') return raySphere(o, d, this.pos.x, this.pos.y, this.pos.z, this.radius, false);
    const s = this.radius / 0.3; // la taille 0,3 correspond à l'échelle humaine
    const y = this.pos.y;
    const head = raySphere(o, d, this.pos.x, y + HUMAN.headY * s, this.pos.z, HUMAN.headR * s, true);
    if (head) return head;
    return rayCapsule(o, d, this.pos.x, y + (HUMAN.bodyY - HUMAN.bodyHalf) * s, y + (HUMAN.bodyY + HUMAN.bodyHalf) * s, this.pos.z, HUMAN.bodyR * s);
  }

  /** Point à viser (tête exclue), utilisé par l'aide manette et les tests. */
  aimPoint(out: THREE.Vector3) {
    out.copy(this.pos);
    if (this.shape === 'human') out.y += 1.2 * (this.radius / 0.3);
    return out;
  }
}

function raySphere(o: THREE.Vector3, d: THREE.Vector3, x: number, y: number, z: number, r: number, head: boolean) {
  const cx = x - o.x;
  const cy = y - o.y;
  const cz = z - o.z;
  const b = cx * d.x + cy * d.y + cz * d.z;
  if (b < 0) return null;
  const miss2 = cx * cx + cy * cy + cz * cz - b * b;
  if (miss2 > r * r) return null;
  return { t: b - Math.sqrt(r * r - miss2), head, offset: Math.sqrt(Math.max(0, miss2)) / r };
}

/** Capsule verticale : distance minimale entre le rayon et son segment. */
function rayCapsule(o: THREE.Vector3, d: THREE.Vector3, x: number, y0: number, y1: number, z: number, r: number) {
  const wx = o.x - x;
  const wz = o.z - z;
  const wy = o.y - y0;
  const len = y1 - y0;
  // Rayon o + t·d, segment y0 + s·(0,1,0), s ∈ [0, len]
  const b = d.y;
  const dd = d.x * wx + d.y * wy + d.z * wz;
  const den = 1 - b * b;
  let t = den > 1e-6 ? (b * wy - dd) / den : 0;
  let s = wy + b * t;
  s = Math.max(0, Math.min(len, s));
  t = -(d.x * wx + d.y * (wy - s) + d.z * wz);
  if (t < 0) return null;
  const px = wx + d.x * t;
  const py = wy + d.y * t - s;
  const pz = wz + d.z * t;
  const m2 = px * px + py * py + pz * pz;
  if (m2 > r * r) return null;
  return { t: Math.max(0, t - Math.sqrt(r * r - m2)), head: false, offset: Math.sqrt(m2) / r };
}
