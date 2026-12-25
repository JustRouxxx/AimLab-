import { clamp } from '@/utils/math';

/**
 * Points d'une élimination : base 100, plus un bonus de vitesse (0 à 100)
 * et un bonus de centrage (0 à 50). Volontairement simple à comprendre.
 */
export function killPoints(seconds: number, par: number, offset: number) {
  const speed = clamp(1 - seconds / par, 0, 1);
  return Math.round(100 + 100 * speed + 50 * (1 - clamp(offset, 0, 1)));
}

export const MISS_PENALTY = 25;

/** Temps de réaction → points : 150 ms ou moins vaut 1000, 600 ms ou plus vaut 100. */
export const reactionPoints = (ms: number) => Math.round(clamp(1000 - (ms - 150) * 2, 100, 1000));

/** Suivi : 100 points par seconde sur la cible, jusqu'à ×2 après 3 s sans la perdre. */
export const trackingPoints = (dt: number, streak: number) => 100 * dt * (1 + clamp(streak / 3, 0, 1));
