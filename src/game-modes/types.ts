import type { TargetManager } from '@/targets/TargetManager';
import type { SessionTracker } from '@/statistics/SessionTracker';
import type { Target } from '@/targets/Target';

export type ModeId = 'flick' | 'tracking' | 'switching' | 'micro' | 'reaction' | 'movement' | 'custom';
export type Difficulty = 'recruit' | 'regular' | 'veteran' | 'elite';
export type Trajectory = 'static' | 'strafe' | 'orbit' | 'wave' | 'erratic';
export type SpawnStyle = 'random' | 'cluster' | 'wide';

/** Paramètres complets d'un entraînement. Chaque mode part d'un préréglage. */
export interface TrainingConfig {
  duration: number;
  count: number;
  /** Rayon de la cible, en mètres. */
  size: number;
  speed: number;
  distance: [number, number];
  trajectory: Trajectory;
  spawn: SpawnStyle;
  /** Durée de vie d'une cible en secondes (0 : illimitée). */
  lifetime: number;
  /** Impacts nécessaires (0 : cible de suivi, indestructible). */
  health: number;
  shape: 'sphere' | 'human';
}

export interface Hit {
  target: Target;
  head: boolean;
  /** Écart au centre : 0 plein centre, 1 au bord. */
  offset: number;
}

export interface ModeContext {
  config: TrainingConfig;
  targets: TargetManager;
  tracker: SessionTracker;
  /** Temps écoulé dans la session, pause exclue. */
  time: number;
  rng: () => number;
  /** Message bref affiché au centre du HUD. */
  notify: (text: string) => void;
}

/** Contrat d'un mode : ses règles d'apparition et son propre calcul de score. */
export interface GameMode {
  start(ctx: ModeContext): void;
  update(ctx: ModeContext, dt: number, aimed: Hit | null): void;
  shot(ctx: ModeContext, hit: Hit | null): void;
}

export interface ModeInfo {
  id: ModeId;
  name: string;
  short: string;
  rules: string;
  /** Indicateur principal affiché dans les bilans. */
  metric: 'accuracy' | 'tracking' | 'reaction';
  config: TrainingConfig;
  create: () => GameMode;
}
