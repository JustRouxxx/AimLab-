import { DIFFICULTIES, MODES } from '@/game-modes';
import type { ModeId } from '@/game-modes/types';
import { mulberry32 } from '@/utils/math';
import type { SessionRecord } from './sessions';

/** Une session rapporte 1 XP par 10 points, plus 1 XP par seconde jouée. */
export function sessionXp(s: SessionRecord) {
  const k = DIFFICULTIES.find((d) => d.id === s.difficulty)?.xp ?? 1;
  return Math.round((s.score / 10 + s.duration) * k);
}

/** Palier du niveau n : 600, 1200, 1800… (coût qui augmente de 600 à chaque niveau). */
export const xpForLevel = (level: number) => 300 * level * (level - 1);

export function levelFrom(xp: number) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const base = xpForLevel(level);
  return { level, into: xp - base, need: xpForLevel(level + 1) - base };
}

export const totalXp = (list: SessionRecord[], bonus: number) => list.reduce((a, s) => a + sessionXp(s), 0) + bonus;

export interface Challenge {
  id: string;
  mode: ModeId;
  label: string;
  goal: number;
  value: (s: SessionRecord) => number;
  xp: number;
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Trois défis tirés de la date : identiques sur tous vos appareils, sans serveur. */
export function dailyChallenges(day = dayKey()): Challenge[] {
  const seed = [...day].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0), 7);
  const rng = mulberry32(seed);
  const pool: Omit<Challenge, 'id'>[] = [
    { mode: 'flick', label: 'Flick Shots : 80 % de précision', goal: 80, value: (s) => (s.shots >= 15 ? (s.accuracy ?? 0) : 0), xp: 200 },
    { mode: 'flick', label: 'Flick Shots : 35 éliminations', goal: 35, value: (s) => s.kills, xp: 200 },
    { mode: 'tracking', label: 'Tracking : 60 % du temps sur la cible', goal: 60, value: (s) => s.tracking ?? 0, xp: 200 },
    { mode: 'switching', label: 'Target Switching : 25 éliminations', goal: 25, value: (s) => s.kills, xp: 250 },
    { mode: 'micro', label: 'Micro Adjustments : série de 12 tirs réussis', goal: 12, value: (s) => s.bestCombo, xp: 250 },
    { mode: 'reaction', label: 'Reaction Time : 8 000 points', goal: 8000, value: (s) => s.score, xp: 200 },
    { mode: 'movement', label: 'Movement Tracking : 45 % du temps sur la cible', goal: 45, value: (s) => s.tracking ?? 0, xp: 250 },
  ];
  const picked: Omit<Challenge, 'id'>[] = [];
  while (picked.length < 3) {
    const c = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    if (!picked.some((p) => p.mode === c.mode)) picked.push(c);
  }
  return picked.map((c, i) => ({ ...c, id: `${day}#${i}` }));
}

export const challengeProgress = (c: Challenge, list: SessionRecord[]) => {
  const day = c.id.split('#')[0];
  return list.filter((s) => s.mode === c.mode && dayKey(new Date(s.date)) === day).reduce((a, s) => Math.max(a, c.value(s)), 0);
};

export type GoalMetric = 'score' | 'accuracy' | 'tracking' | 'reaction' | 'sessions';
export interface Goal {
  id: string;
  mode: ModeId;
  metric: GoalMetric;
  target: number;
}

export const GOAL_LABEL: Record<GoalMetric, string> = {
  score: 'Score', accuracy: 'Précision (%)', tracking: 'Temps sur cible (%)', reaction: 'Réaction (ms max)', sessions: 'Sessions jouées',
};

export function goalProgress(g: Goal, all: SessionRecord[]) {
  const list = all.filter((s) => s.mode === g.mode);
  if (g.metric === 'sessions') return { value: list.length, done: list.length >= g.target };
  if (g.metric === 'reaction') {
    const v = list.reduce((a, s) => (s.reaction !== null ? Math.min(a, s.reaction) : a), Infinity);
    return { value: v === Infinity ? 0 : v, done: v <= g.target };
  }
  const metric = g.metric;
  const v = list.reduce((a, s) => Math.max(a, s[metric] ?? 0), 0);
  return { value: v, done: v >= g.target };
}

export const records = (all: SessionRecord[]) =>
  MODES.map((m) => ({
    mode: m,
    best: all.filter((s) => s.mode === m.id).reduce<SessionRecord | null>((a, s) => (!a || s.score > a.score ? s : a), null),
  }));
