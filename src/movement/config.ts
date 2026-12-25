/** Gabarit du joueur, en mètres. */
export const BODY = {
  radius: 0.34,
  standHeight: 1.78,
  crouchHeight: 1.22,
  /** Les yeux sont 14 cm sous le sommet du crâne : 1,64 m debout. */
  eyeFromTop: 0.14,
  stepHeight: 0.42,
} as const;

export interface MovementTuning {
  runSpeed: number;
  sprintSpeed: number;
  acceleration: number;
  deceleration: number;
  airControl: number;
  gravity: number;
  jumpHeight: number;
  slideDuration: number;
  tacDuration: number;
}

/**
 * Valeurs calibrées au ressenti « FPS militaire rapide ». Ce ne sont pas des
 * données extraites de MW3 : l'éditeur ne publie pas ces chiffres.
 */
export const DEFAULT_TUNING: MovementTuning = {
  runSpeed: 5.1,
  sprintSpeed: 6.9,
  acceleration: 58,
  deceleration: 46,
  airControl: 0.22,
  gravity: 20.3,
  jumpHeight: 1.0,
  slideDuration: 0.62,
  tacDuration: 3,
};
