export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Lissage exponentiel : donne le même résultat à 30, 60 ou 240 images/s. */
export const damp = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * Math.exp(-rate * dt);

export const approach = (v: number, target: number, step: number) =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);

/** Ramène un angle (radians) dans [-π, π]. */
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Ressort à amortissement critique, intégré par sa solution exacte.
 * Aucun rebond, aucune instabilité, et aucun écart selon la fréquence d'images.
 */
export class Spring {
  x = 0;
  v = 0;
  constructor(public omega: number) {}
  kick(v: number) {
    this.v += v;
  }
  update(target: number, dt: number) {
    const x = this.x - target;
    const e = Math.exp(-this.omega * dt);
    const c = this.v + this.omega * x;
    this.x = target + (x + c * dt) * e;
    this.v = (this.v - this.omega * c * dt) * e;
    return this.x;
  }
  reset() {
    this.x = this.v = 0;
  }
}

/** Générateur pseudo-aléatoire à graine (décors et défis reproductibles). */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng: () => number, lo: number, hi: number) => lo + rng() * (hi - lo);
