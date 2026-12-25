import { create } from 'zustand';
import type { GameSpec } from '@/scenes/GameEngine';
import type { SessionRecord } from '@/statistics/sessions';

export type Page = 'home' | 'play' | 'armory' | 'stats' | 'progress' | 'settings';
export const TABS: { id: Page; label: string }[] = [
  { id: 'play', label: 'Jouer' },
  { id: 'armory', label: 'Armurerie' },
  { id: 'stats', label: 'Statistiques' },
  { id: 'progress', label: 'Progression' },
  { id: 'settings', label: 'Réglages' },
];

interface UiState {
  page: Page;
  game: GameSpec | null;
  /** Change à chaque lancement : force un moteur neuf quand on rejoue. */
  run: number;
  result: { record: SessionRecord; completed: string[] } | null;
  go: (page: Page) => void;
  launch: (spec: GameSpec) => void;
  finish: (record: SessionRecord, completed: string[]) => void;
  quit: () => void;
}

export const useUi = create<UiState>()((set) => ({
  page: 'home',
  game: null,
  run: 0,
  result: null,
  go: (page) => set({ page }),
  launch: (game) => set((s) => ({ game, result: null, run: s.run + 1 })),
  finish: (record, completed) => set({ result: { record, completed } }),
  quit: () => set({ game: null, result: null }),
}));
