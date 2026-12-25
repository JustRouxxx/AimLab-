import { create } from 'zustand';
import type { InputKind } from '@/controls/InputManager';
import type { MoveState } from '@/movement/MovementController';

export type GameStatus = 'loading' | 'ready' | 'countdown' | 'running' | 'paused' | 'ended' | 'error';

export interface HudState {
  status: GameStatus;
  progress: number;
  countdown: number;
  /** Temps restant, en secondes (temps écoulé en exploration libre). */
  time: number;
  score: number;
  accuracy: number | null;
  tracking: number | null;
  combo: number;
  ammo: number;
  magazine: number;
  reloading: boolean;
  speed: number;
  move: MoveState;
  tac: number;
  fps: number;
  input: InputKind;
  error: string;
}

export const initialHud: HudState = {
  status: 'loading', progress: 0, countdown: 0, time: 0, score: 0, accuracy: null, tracking: null, combo: 0,
  ammo: 0, magazine: 0, reloading: false, speed: 0, move: 'idle', tac: 1, fps: 0, input: 'mouse', error: '',
};

/** État du HUD, rafraîchi 12 fois par seconde : React ne ralentit pas la boucle de jeu. */
export const useHud = create<HudState>()(() => initialHud);
