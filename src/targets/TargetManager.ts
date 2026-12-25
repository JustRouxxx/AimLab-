import * as THREE from 'three';
import type { TrainingConfig } from '@/game-modes/types';
import type { CollisionWorld } from '@/movement/CollisionWorld';
import type { SpawnZone } from '@/environments/types';
import { clamp, range } from '@/utils/math';
import { buildTargetMesh } from './meshes';
import { Target } from './Target';
import { createMotion, stepMotion } from './trajectories';

export interface Aimed {
  target: Target;
  head: boolean;
  offset: number;
  t: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Fait apparaître, anime, touche et recycle les cibles. */
export class TargetManager {
  readonly group = new THREE.Group();
  readonly active = new Set<Target>();
  onDestroyed: (t: Target) => void = () => undefined;
  color = new THREE.Color('#ff4a3d');

  private pool: Target[] = [];
  private lastDir: THREE.Vector3 | null = null;
  private readonly p = new THREE.Vector3();
  private readonly d = new THREE.Vector3();

  constructor(
    private world: CollisionWorld,
    private zones: SpawnZone[],
    private config: TrainingConfig,
    private eye: THREE.Vector3,
    private look: () => THREE.Vector3,
    private rng: () => number,
  ) {}

  /**
   * Cherche un point visible, à la bonne distance et sans chevauchement.
   * Si les zones du décor n'en offrent aucun, élargit les contraintes par paliers.
   */
  spawn(): Target | null {
    const c = this.config;
    const human = c.shape === 'human';
    const r = c.size;
    const spread = c.spawn === 'cluster' ? 7 : c.spawn === 'wide' ? 75 : 34;
    const anchor = c.spawn === 'cluster' && this.lastDir ? this.lastDir : this.look();
    let found = false;
    for (let i = 0; i < 260 && !found; i++) {
      const relax = i < 120 ? 1 : i < 200 ? 2 : 6;
      const z = this.zones[Math.floor(this.rng() * this.zones.length)];
      // Vise d'abord un angle et une distance, puis vérifie que le point est dans une zone.
      if (this.rng() < 0.6) {
        const yaw = Math.atan2(-anchor.x, -anchor.z) + range(this.rng, -spread, spread) * relax * (Math.PI / 180);
        const pitch = Math.asin(clamp(anchor.y, -0.3, 0.3)) + range(this.rng, -1, 1) * Math.min(spread, 14) * (Math.PI / 180);
        const dist = range(this.rng, c.distance[0], c.distance[1]);
        this.p.set(this.eye.x - Math.sin(yaw) * dist, this.eye.y + Math.sin(pitch) * dist, this.eye.z - Math.cos(yaw) * dist);
        const zone = this.zones.find((q) => Math.abs(this.p.x - q.x) <= q.w / 2 && Math.abs(this.p.z - q.z) <= q.d / 2 && this.p.y >= q.y && this.p.y <= q.y + q.h);
        if (human) {
          const g = this.zones.find((q) => Math.abs(this.p.x - q.x) <= q.w / 2 && Math.abs(this.p.z - q.z) <= q.d / 2);
          if (!g) continue;
          this.p.y = g.y;
        } else if (!zone) continue;
      } else {
        this.p.set(z.x + range(this.rng, -0.5, 0.5) * z.w, human ? z.y : z.y + this.rng() * z.h, z.z + range(this.rng, -0.5, 0.5) * z.d);
      }
      found = this.valid(this.p, r, human, anchor, spread * relax, relax);
    }
    if (!found) return null;

    const t = this.obtain(c.shape);
    t.origin.copy(this.p);
    t.pos.copy(this.p);
    t.radius = r;
    t.age = 0;
    t.flash = 0;
    t.maxHealth = t.health = c.health;
    if (c.health === 0) t.health = Infinity;
    t.trajectory = c.trajectory;
    t.motion = createMotion(this.rng);
    this.d.copy(this.p).sub(this.eye).setY(0).normalize();
    t.axis.crossVectors(this.d, UP).normalize();
    t.span = this.freeSpan(t, human);
    this.lastDir = this.p.clone().sub(this.eye).normalize();
    t.material.color.copy(this.color);
    t.material.emissive.copy(this.color);
    this.group.add(t.object);
    this.active.add(t);
    this.place(t);
    return t;
  }

  private valid(p: THREE.Vector3, r: number, human: boolean, anchor: THREE.Vector3, spread: number, relax: number) {
    const c = this.config;
    const cy = human ? p.y + 1.2 : p.y;
    this.d.set(p.x - this.eye.x, cy - this.eye.y, p.z - this.eye.z);
    const dist = this.d.length();
    if (dist < c.distance[0] / relax || dist < 2.5 || dist > c.distance[1] * relax) return false;
    this.d.divideScalar(dist);
    const angle = Math.acos(clamp(this.d.dot(anchor), -1, 1)) * (180 / Math.PI);
    if (angle > spread) return false;
    for (const o of this.active) if (Math.hypot(o.pos.x - p.x, o.pos.y - p.y, o.pos.z - p.z) < (human ? 1.1 : o.radius + r + 0.35)) return false;
    if (human) {
      if (this.world.sphereBlocked(p.x, p.y + 0.6, p.z, 0.32) || this.world.sphereBlocked(p.x, p.y + 1.5, p.z, 0.3)) return false;
      return this.world.visible(this.eye.x, this.eye.y, this.eye.z, p.x, p.y + 1.62, p.z) && this.world.visible(this.eye.x, this.eye.y, this.eye.z, p.x, p.y + 1.15, p.z);
    }
    if (this.world.sphereBlocked(p.x, p.y, p.z, r + 0.05)) return false;
    // Centre et deux bords visibles : la cible n'apparaît jamais à moitié cachée.
    const sx = -this.d.z * r * 0.8;
    const sz = this.d.x * r * 0.8;
    const e = this.eye;
    return this.world.visible(e.x, e.y, e.z, p.x, p.y, p.z) && this.world.visible(e.x, e.y, e.z, p.x + sx, p.y, p.z + sz) && this.world.visible(e.x, e.y, e.z, p.x - sx, p.y, p.z - sz);
  }

  /** Mesure l'espace libre de chaque côté pour que la trajectoire évite les murs. */
  private freeSpan(t: Target, human: boolean) {
    const want = clamp(this.config.speed * 1.1, 1.2, 6);
    const y = t.origin.y + (human ? 0.9 : 0);
    const free = (s: number) => {
      let d = 0;
      while (d < want) {
        const n = d + 0.3;
        const x = t.origin.x + t.axis.x * n * s;
        const z = t.origin.z + t.axis.z * n * s;
        if (this.world.sphereBlocked(x, y, z, human ? 0.35 : t.radius + 0.1) || !this.world.visible(this.eye.x, this.eye.y, this.eye.z, x, y + (human ? 0.5 : 0), z)) break;
        d = n;
      }
      return d;
    };
    const a = free(1);
    const b = free(-1);
    // Recentre la course au milieu de l'espace disponible.
    const shift = (a - b) / 2;
    t.origin.addScaledVector(t.axis, shift);
    t.motion.u = -shift;
    return (a + b) / 2;
  }

  private obtain(shape: 'sphere' | 'human') {
    const i = this.pool.findIndex((t) => t.shape === shape);
    if (i >= 0) return this.pool.splice(i, 1)[0];
    const m = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05 });
    return new Target(shape, buildTargetMesh(shape, m), m);
  }

  remove(t: Target, destroyed = false) {
    if (!this.active.delete(t)) return;
    this.group.remove(t.object);
    this.pool.push(t);
    if (destroyed) this.onDestroyed(t);
  }

  update(dt: number) {
    for (const t of this.active) {
      t.age += dt;
      t.flash = Math.max(0, t.flash - dt * 7);
      if (t.span > 0.3) stepMotion(t.motion, t.trajectory, this.config.speed, t.span, dt, this.rng);
      this.place(t);
    }
  }

  private place(t: Target) {
    const m = t.motion;
    t.pos.copy(t.origin).addScaledVector(t.axis, m.u);
    t.pos.y += t.shape === 'human' ? Math.max(0, m.v) : m.v;
    if (t.shape === 'sphere') t.pos.y = Math.max(t.pos.y, t.radius + 0.05);
    t.object.position.copy(t.pos);
    // Apparition en 70 ms : nette, sans être un saut brutal. La zone de tir est pleine d'emblée.
    const grow = Math.min(1, 0.6 + (t.age / 0.07) * 0.4);
    t.object.scale.setScalar((t.shape === 'human' ? t.radius / 0.3 : t.radius) * grow);
    t.object.rotation.y = Math.atan2(this.eye.x - t.pos.x, this.eye.z - t.pos.z);
    t.material.emissiveIntensity = (t.shape === 'human' ? 0.28 : 0.42) + t.flash * 1.6;
  }

  /** Cible la plus proche traversée par le rayon, si aucun mur ne la masque. */
  raycast(o: THREE.Vector3, d: THREE.Vector3): Aimed | null {
    let best: Aimed | null = null;
    for (const t of this.active) {
      const h = t.intersect(o, d);
      if (h && (!best || h.t < best.t)) best = { target: t, ...h };
    }
    if (best && this.world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, best.t)) return null;
    return best;
  }

  /** Écart angulaire (radians) entre la visée et le bord de la cible la plus proche. */
  nearestAngle(o: THREE.Vector3, d: THREE.Vector3) {
    let best = Infinity;
    for (const t of this.active) {
      t.aimPoint(this.p).sub(o);
      const dist = this.p.length();
      const a = Math.acos(clamp(this.p.dot(d) / dist, -1, 1)) - Math.atan(t.radius / dist);
      best = Math.min(best, a);
    }
    return Math.max(0, best);
  }

  clear() {
    for (const t of [...this.active]) this.remove(t);
    this.lastDir = null;
  }

  dispose() {
    this.clear();
    for (const t of this.pool) t.material.dispose();
  }
}
