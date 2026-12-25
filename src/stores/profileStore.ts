import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MODES, type Difficulty, type ModeId, type TrainingConfig } from '@/game-modes';
import { challengeProgress, dailyChallenges, sessionXp, type Goal } from '@/statistics/progression';
import { sanitizeSession, type SessionRecord } from '@/statistics/sessions';

/** Au-delà, les plus anciennes sessions sont retirées de l'historique ; leur XP est conservée. */
const MAX_SESSIONS = 500;

export interface Loadout {
  mode: ModeId;
  env: string;
  weapon: string;
  difficulty: Difficulty;
}

export interface CustomPreset {
  id: string;
  name: string;
  config: TrainingConfig;
}

export interface ProfileData {
  sessions: SessionRecord[];
  bonusXp: number;
  claimed: string[];
  goals: Goal[];
  loadout: Loadout;
  custom: TrainingConfig;
  presets: CustomPreset[];
}

interface ProfileState extends ProfileData {
  addSession: (s: SessionRecord) => { completed: string[] };
  setLoadout: (p: Partial<Loadout>) => void;
  setCustom: (p: Partial<TrainingConfig>) => void;
  savePreset: (name: string) => void;
  removePreset: (id: string) => void;
  addGoal: (g: Omit<Goal, 'id'>) => void;
  removeGoal: (id: string) => void;
  importData: (raw: unknown, merge: boolean) => number;
  clear: () => void;
}

const customDefault = MODES.find((m) => m.id === 'custom')!.config;

const empty = (): ProfileData => ({
  sessions: [], bonusXp: 0, claimed: [], goals: [], presets: [],
  loadout: { mode: 'flick', env: 'range', weapon: 'sp46', difficulty: 'regular' },
  custom: { ...customDefault },
});

function sanitizeConfig(raw: unknown): TrainingConfig {
  const out = { ...customDefault, distance: [...customDefault.distance] as [number, number] };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  const n = (k: 'duration' | 'count' | 'size' | 'speed' | 'lifetime' | 'health', lo: number, hi: number) => {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, v));
  };
  n('duration', 15, 300); n('count', 1, 12); n('size', 0.06, 0.8); n('speed', 0, 10); n('lifetime', 0, 10); n('health', 0, 10);
  out.count = Math.round(out.count);
  if (Array.isArray(r.distance) && r.distance.length === 2 && r.distance.every((x) => typeof x === 'number' && x >= 3 && x <= 60)) {
    out.distance = [Math.min(...(r.distance as number[])), Math.max(...(r.distance as number[]))];
  }
  if (['static', 'strafe', 'orbit', 'wave', 'erratic'].includes(r.trajectory as string)) out.trajectory = r.trajectory as TrainingConfig['trajectory'];
  if (['random', 'cluster', 'wide'].includes(r.spawn as string)) out.spawn = r.spawn as TrainingConfig['spawn'];
  if (r.shape === 'human' || r.shape === 'sphere') out.shape = r.shape;
  return out;
}

export function sanitizeProfile(raw: unknown): ProfileData {
  const out = empty();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Record<keyof ProfileData, unknown>>;
  if (Array.isArray(r.sessions)) out.sessions = r.sessions.map(sanitizeSession).filter((s): s is SessionRecord => !!s).slice(-MAX_SESSIONS);
  if (typeof r.bonusXp === 'number' && r.bonusXp >= 0 && Number.isFinite(r.bonusXp)) out.bonusXp = r.bonusXp;
  if (Array.isArray(r.claimed)) out.claimed = r.claimed.filter((x): x is string => typeof x === 'string').slice(-60);
  if (Array.isArray(r.goals))
    out.goals = (r.goals as Goal[])
      .filter((g) => g && typeof g.id === 'string' && MODES.some((m) => m.id === g.mode) && ['score', 'accuracy', 'tracking', 'reaction', 'sessions'].includes(g.metric) && g.target > 0)
      .slice(0, 20);
  if (r.loadout && typeof r.loadout === 'object') {
    const l = r.loadout as Loadout;
    if (MODES.some((m) => m.id === l.mode)) out.loadout.mode = l.mode;
    if (typeof l.env === 'string') out.loadout.env = l.env;
    if (typeof l.weapon === 'string') out.loadout.weapon = l.weapon;
    if (['recruit', 'regular', 'veteran', 'elite'].includes(l.difficulty)) out.loadout.difficulty = l.difficulty;
  }
  out.custom = sanitizeConfig(r.custom);
  if (Array.isArray(r.presets))
    out.presets = (r.presets as CustomPreset[])
      .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
      .slice(0, 20)
      .map((p) => ({ id: p.id, name: p.name.slice(0, 30), config: sanitizeConfig(p.config) }));
  return out;
}

const uid = () => Math.random().toString(36).slice(2, 9);

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      ...empty(),
      addSession: (s) => {
        const all = [...get().sessions, s];
        const sessions = all.slice(-MAX_SESSIONS);
        const dropped = all.slice(0, -MAX_SESSIONS).reduce((a, x) => a + sessionXp(x), 0);
        const fresh = dailyChallenges().filter((c) => !get().claimed.includes(c.id) && challengeProgress(c, sessions) >= c.goal);
        set((p) => ({
          sessions,
          claimed: [...p.claimed, ...fresh.map((c) => c.id)].slice(-60),
          bonusXp: p.bonusXp + dropped + fresh.reduce((a, c) => a + c.xp, 0),
        }));
        return { completed: fresh.map((c) => c.label) };
      },
      setLoadout: (p) => set((s) => ({ loadout: { ...s.loadout, ...p } })),
      setCustom: (p) => set((s) => ({ custom: { ...s.custom, ...p } })),
      savePreset: (name) => set((s) => ({ presets: [...s.presets, { id: uid(), name: name.slice(0, 30), config: { ...s.custom } }].slice(-20) })),
      removePreset: (id) => set((s) => ({ presets: s.presets.filter((p) => p.id !== id) })),
      addGoal: (g) => set((s) => ({ goals: [...s.goals, { ...g, id: uid() }].slice(-20) })),
      removeGoal: (id) => set((s) => ({ goals: s.goals.filter((g) => g.id !== id) })),
      importData: (raw, merge) => {
        const next = sanitizeProfile(raw);
        if (merge) {
          const ids = new Set(get().sessions.map((s) => s.id));
          const added = next.sessions.filter((s) => !ids.has(s.id));
          set((s) => ({
            sessions: [...s.sessions, ...added].sort((a, b) => a.date - b.date).slice(-MAX_SESSIONS),
            bonusXp: Math.max(s.bonusXp, next.bonusXp),
            claimed: [...new Set([...s.claimed, ...next.claimed])].slice(-60),
          }));
          return added.length;
        }
        set(next);
        return next.sessions.length;
      },
      clear: () => set(empty()),
    }),
    {
      name: 'vantage.profile',
      version: 1,
      merge: (saved, current) => ({ ...current, ...sanitizeProfile(saved) }),
    },
  ),
);
