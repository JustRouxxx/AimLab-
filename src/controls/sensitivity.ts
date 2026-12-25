import { clamp, DEG } from '@/utils/math';

/**
 * Modèle de sensibilité
 * ---------------------
 * rotation (degrés) = mouvement souris (counts) × yaw du jeu × sensibilité
 *
 * `yaw` est la constante de chaque jeu. L'application utilise en interne celle
 * de Call of Duty (0,0066°/count) : une sensibilité CoD se recopie telle quelle.
 */
export const COD_YAW = 0.0066;

export const GAMES = [
  { id: 'cod', name: 'Call of Duty (MW / Warzone)', yaw: COD_YAW },
  { id: 'ow', name: 'Overwatch 2', yaw: 0.0066 },
  { id: 'cs', name: 'Counter-Strike 2', yaw: 0.022 },
  { id: 'apex', name: 'Apex Legends', yaw: 0.022 },
  { id: 'valorant', name: 'VALORANT', yaw: 0.07 },
  { id: 'fortnite', name: 'Fortnite (%)', yaw: 0.005555 },
] as const;

export type GameId = (typeof GAMES)[number]['id'];

export const convertSensitivity = (value: number, from: GameId, to: GameId) => {
  const yaw = (id: GameId) => GAMES.find((g) => g.id === id)!.yaw;
  return (value * yaw(from)) / yaw(to);
};

/** Distance de souris (cm) pour un tour complet. */
export const cmPer360 = (sens: number, dpi: number, yaw = COD_YAW) => (360 / (sens * yaw) / dpi) * 2.54;

export interface LookSettings {
  sensX: number;
  sensY: number;
  adsSens: number;
  /** Conserve le même ressenti sous optique en tenant compte du zoom. */
  adsRelative: boolean;
  invertX: boolean;
  invertY: boolean;
  cursorSpeed: number;
}

/** Facteur appliqué en visée. `ads` interpole pour éviter tout saut brusque. */
export const adsFactor = (s: Pick<LookSettings, 'adsSens' | 'adsRelative'>, ads: number, zoom: number) =>
  1 + (s.adsSens * (s.adsRelative ? 1 / zoom : 1) - 1) * ads;

/** Mouvement souris → rotation en radians (lacet, tangage). */
export function mouseToLook(dx: number, dy: number, s: LookSettings, ads: number, zoom: number) {
  const k = COD_YAW * DEG * s.cursorSpeed * adsFactor(s, ads, zoom);
  return {
    yaw: -dx * s.sensX * k * (s.invertX ? -1 : 1),
    pitch: -dy * s.sensY * k * (s.invertY ? -1 : 1),
  };
}

export type StickCurve = 'standard' | 'linear' | 'dynamic';

/** Courbes de réponse du stick, entrée et sortie dans [0, 1]. */
export function stickCurve(v: number, curve: StickCurve) {
  if (curve === 'linear') return v;
  if (curve === 'standard') return v ** 1.9;
  // Dynamique : courbe en S, rapide à démarrer, précise au milieu.
  return clamp(v < 0.5 ? 0.62 * v ** 1.15 : 0.62 * 0.5 ** 1.15 + (1 - 0.62 * 0.5 ** 1.15) * ((v - 0.5) / 0.5) ** 1.35, 0, 1);
}

/** Zone morte radiale : la direction du stick est conservée. */
export function deadzone(x: number, y: number, dead: number) {
  const m = Math.hypot(x, y);
  if (m <= dead) return { x: 0, y: 0, m: 0 };
  const n = Math.min(1, (m - dead) / (0.98 - dead));
  return { x: x / m, y: y / m, m: n };
}

/** Vitesse de rotation (degrés/s) pour une sensibilité manette de 1 à 20. */
export const stickSpeed = (sens: number) => 34 + sens * 30;
