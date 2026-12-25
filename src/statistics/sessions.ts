import type { Difficulty, ModeId } from '@/game-modes/types';
import type { SessionTracker } from './SessionTracker';

export interface SessionRecord {
  id: string;
  date: number;
  mode: ModeId;
  env: string;
  weapon: string;
  difficulty: Difficulty;
  input: 'mouse' | 'gamepad' | 'touch';
  duration: number;
  score: number;
  shots: number;
  hits: number;
  heads: number;
  kills: number;
  expired: number;
  /** Tirs réussis / tirs, en % (null sans tir). */
  accuracy: number | null;
  /** Temps passé sur la cible, en % (null hors modes de suivi). */
  tracking: number | null;
  /** Temps de réaction moyen en ms (null si aucune mesure). */
  reaction: number | null;
  bestCombo: number;
  timeline: number[];
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function buildRecord(
  t: SessionTracker,
  meta: Pick<SessionRecord, 'mode' | 'env' | 'weapon' | 'difficulty' | 'input' | 'duration'>,
  now = Date.now(),
): SessionRecord {
  return {
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    date: now,
    ...meta,
    duration: round1(meta.duration),
    score: Math.round(t.score),
    shots: t.shots,
    hits: t.hits,
    heads: t.heads,
    kills: t.kills,
    expired: t.expired,
    accuracy: t.shots ? round1((t.hits / t.shots) * 100) : null,
    tracking: t.trackable > 0 ? round1((t.onTarget / t.trackable) * 100) : null,
    reaction: t.reactions.length ? Math.round(t.reactions.reduce((a, b) => a + b, 0) / t.reactions.length) : null,
    bestCombo: t.bestCombo,
    timeline: [...t.timeline],
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const present = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);

export function summarize(list: SessionRecord[]) {
  const shots = list.reduce((a, s) => a + s.shots, 0);
  const hits = list.reduce((a, s) => a + s.hits, 0);
  return {
    count: list.length,
    time: list.reduce((a, s) => a + s.duration, 0),
    shots,
    hits,
    kills: list.reduce((a, s) => a + s.kills, 0),
    accuracy: shots ? (hits / shots) * 100 : null,
    tracking: mean(present(list.map((s) => s.tracking))),
    reaction: mean(present(list.map((s) => s.reaction))),
    best: list.reduce((a, s) => Math.max(a, s.score), 0),
  };
}

/** Sessions comparables : même mode et même difficulté. */
export const peers = (all: SessionRecord[], s: Pick<SessionRecord, 'mode' | 'difficulty'>) =>
  all.filter((x) => x.mode === s.mode && x.difficulty === s.difficulty);

/** Compare une session à celles qui la précèdent (5 dernières pour la moyenne). */
export function compare(all: SessionRecord[], s: SessionRecord) {
  const before = peers(all, s).filter((x) => x.id !== s.id && x.date <= s.date).sort((a, b) => b.date - a.date);
  const avg = mean(before.slice(0, 5).map((x) => x.score));
  const best = before.reduce((a, x) => Math.max(a, x.score), 0);
  return {
    previous: before.length,
    best: Math.max(best, s.score),
    isRecord: s.score > 0 && s.score > best,
    delta: avg ? ((s.score - avg) / avg) * 100 : null,
  };
}

const MODES: ModeId[] = ['flick', 'tracking', 'switching', 'micro', 'reaction', 'movement', 'custom'];
const DIFFS: Difficulty[] = ['recruit', 'regular', 'veteran', 'elite'];

/** Valide une session issue d'un fichier importé. Null si elle est inexploitable. */
export function sanitizeSession(raw: unknown): SessionRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const num = (k: string, max = 1e9) => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? Math.min(max, Math.max(0, r[k] as number)) : 0);
  const opt = (k: string, max: number) => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? Math.min(max, Math.max(0, r[k] as number)) : null);
  const str = (k: string) => (typeof r[k] === 'string' ? (r[k] as string).slice(0, 40) : '');
  if (!str('id') || !num('date', 8.64e15) || !MODES.includes(r.mode as ModeId)) return null;
  return {
    id: str('id'),
    date: num('date', 8.64e15),
    mode: r.mode as ModeId,
    env: str('env'),
    weapon: str('weapon'),
    difficulty: DIFFS.includes(r.difficulty as Difficulty) ? (r.difficulty as Difficulty) : 'regular',
    input: r.input === 'gamepad' || r.input === 'touch' ? r.input : 'mouse',
    duration: num('duration', 3600),
    score: num('score'),
    shots: num('shots'),
    hits: Math.min(num('hits'), num('shots')),
    heads: num('heads'),
    kills: num('kills'),
    expired: num('expired'),
    accuracy: opt('accuracy', 100),
    tracking: opt('tracking', 100),
    reaction: opt('reaction', 60000),
    bestCombo: num('bestCombo'),
    timeline: Array.isArray(r.timeline) ? r.timeline.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(0, 600) : [],
  };
}
