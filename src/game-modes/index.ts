import { CustomMode, FlickMode, MicroMode, MovementTrackingMode, ReactionMode, SwitchingMode, TrackingMode } from './modes';
import type { Difficulty, ModeId, ModeInfo, TrainingConfig } from './types';

export * from './types';

export const MODES: ModeInfo[] = [
  {
    id: 'flick', name: 'Flick Shots', short: 'Acquérir vite, tirer juste.',
    rules: 'Une cible apparaît, un tir la détruit. Plus vous êtes rapide et centré, plus elle rapporte. Tir manqué : −25.',
    metric: 'accuracy', create: () => new FlickMode(),
    config: { duration: 60, count: 1, size: 0.26, speed: 0, distance: [9, 22], trajectory: 'static', spawn: 'random', lifetime: 1.9, health: 1, shape: 'sphere' },
  },
  {
    id: 'tracking', name: 'Tracking', short: 'Rester sur la cible.',
    rules: 'Gardez le viseur sur la cible. 100 points par seconde, doublés après 3 secondes sans la perdre.',
    metric: 'tracking', create: () => new TrackingMode(),
    config: { duration: 60, count: 1, size: 0.34, speed: 3.6, distance: [9, 15], trajectory: 'strafe', spawn: 'random', lifetime: 0, health: 0, shape: 'sphere' },
  },
  {
    id: 'switching', name: 'Target Switching', short: 'Passer de l’une à l’autre.',
    rules: 'Cinq cibles par vague, trois impacts chacune, la tête compte double. Le temps de transfert fait le score.',
    metric: 'accuracy', create: () => new SwitchingMode(),
    config: { duration: 60, count: 5, size: 0.3, speed: 0.8, distance: [8, 20], trajectory: 'strafe', spawn: 'wide', lifetime: 0, health: 3, shape: 'human' },
  },
  {
    id: 'micro', name: 'Micro Adjustments', short: 'Petites corrections, grande précision.',
    rules: 'Des cibles minuscules apparaissent près de la précédente. Le centrage compte double. Tir manqué : −50.',
    metric: 'accuracy', create: () => new MicroMode(),
    config: { duration: 60, count: 1, size: 0.1, speed: 0, distance: [10, 17], trajectory: 'static', spawn: 'cluster', lifetime: 2.6, health: 1, shape: 'sphere' },
  },
  {
    id: 'reaction', name: 'Reaction Time', short: 'Attendre. Voir. Tirer.',
    rules: 'La cible surgit après un délai aléatoire, près de votre viseur. Tirer avant son apparition coûte 200 points.',
    metric: 'reaction', create: () => new ReactionMode(),
    config: { duration: 45, count: 1, size: 0.55, speed: 0, distance: [9, 14], trajectory: 'static', spawn: 'cluster', lifetime: 2, health: 1, shape: 'sphere' },
  },
  {
    id: 'movement', name: 'Movement Tracking', short: 'Suivre un joueur imprévisible.',
    rules: 'La silhouette change de trajectoire toutes les 5 secondes. Le suivi rapporte, les tirs au but ajoutent un bonus.',
    metric: 'tracking', create: () => new MovementTrackingMode(),
    config: { duration: 60, count: 1, size: 0.3, speed: 4.6, distance: [8, 16], trajectory: 'erratic', spawn: 'random', lifetime: 0, health: 0, shape: 'human' },
  },
  {
    id: 'custom', name: 'Custom Training', short: 'Vos règles.',
    rules: 'Réglez le nombre, la taille, la vitesse, la distance, la trajectoire et l’apparition des cibles.',
    metric: 'accuracy', create: () => new CustomMode(),
    config: { duration: 60, count: 3, size: 0.25, speed: 2, distance: [8, 20], trajectory: 'strafe', spawn: 'random', lifetime: 4, health: 1, shape: 'sphere' },
  },
];

export const getMode = (id: ModeId) => MODES.find((m) => m.id === id) ?? MODES[0];

export const DIFFICULTIES: { id: Difficulty; name: string; size: number; speed: number; life: number; xp: number }[] = [
  { id: 'recruit', name: 'Recrue', size: 1.4, speed: 0.7, life: 1.5, xp: 0.8 },
  { id: 'regular', name: 'Régulier', size: 1, speed: 1, life: 1, xp: 1 },
  { id: 'veteran', name: 'Vétéran', size: 0.78, speed: 1.25, life: 0.78, xp: 1.25 },
  { id: 'elite', name: 'Élite', size: 0.6, speed: 1.5, life: 0.6, xp: 1.5 },
];

export function applyDifficulty(c: TrainingConfig, d: Difficulty): TrainingConfig {
  const k = DIFFICULTIES.find((x) => x.id === d) ?? DIFFICULTIES[1];
  // Une silhouette garde sa taille humaine : la difficulté joue sur sa vitesse.
  return { ...c, size: c.shape === 'human' ? c.size : c.size * k.size, speed: c.speed * k.speed, lifetime: c.lifetime * k.life };
}
