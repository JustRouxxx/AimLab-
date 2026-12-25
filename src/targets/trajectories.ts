import { range } from '@/utils/math';
import type { Trajectory } from '@/game-modes/types';

export interface Motion {
  /** Décalage latéral et vertical, en mètres, autour du point d'apparition. */
  u: number;
  v: number;
  t: number;
  dir: number;
  next: number;
  phase: number;
  vu: number;
}

export const createMotion = (rng: () => number): Motion => ({
  u: 0, v: 0, t: 0, dir: rng() < 0.5 ? -1 : 1, next: range(rng, 0.4, 1), phase: rng() * Math.PI * 2, vu: 0,
});

/** Avance une trajectoire. `span` borne l'amplitude latérale. */
export function stepMotion(m: Motion, kind: Trajectory, speed: number, span: number, dt: number, rng: () => number) {
  if (kind === 'static' || speed === 0) return;
  m.t += dt;
  const w = speed / Math.max(span, 0.5);
  // La hauteur rejoint sa consigne en douceur : changer de trajectoire ne crée aucun saut.
  const settle = (v: number) => {
    m.v += (v - m.v) * (1 - Math.exp(-8 * dt));
  };
  if (kind === 'orbit') {
    m.phase += w * dt;
    const goal = Math.sin(m.phase) * span * 0.9;
    const step = speed * 1.5 * dt;
    m.u += Math.max(-step, Math.min(step, goal - m.u));
    settle((1 + Math.cos(m.phase)) * Math.min(span, 3) * 0.25);
    return;
  }
  if (kind === 'erratic') {
    m.next -= dt;
    if (m.next <= 0) {
      m.next = range(rng, 0.25, 0.9);
      if (rng() < 0.75) m.dir = -m.dir;
    }
  }
  if (m.u > span) m.dir = -1;
  if (m.u < -span) m.dir = 1;
  // Changement de sens rapide mais continu, comme un joueur qui strafe.
  const goal = m.dir * speed;
  const step = Math.max(speed, 2) * 9 * dt;
  m.vu += Math.max(-step, Math.min(step, goal - m.vu));
  m.u += m.vu * dt;
  if (kind === 'wave') settle(0.4 + Math.sin(m.t * 2.2 + m.phase) * 0.4);
  if (kind === 'erratic') settle(Math.max(0, Math.sin(m.t * 1.7 + m.phase)) ** 6 * 0.7);
  if (kind === 'strafe') settle(0);
}
