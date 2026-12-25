import { describe, expect, it } from 'vitest';
import { cmPer360, convertSensitivity, deadzone, mouseToLook, stickCurve } from '@/controls/sensitivity';
import { killPoints, reactionPoints, trackingPoints } from '@/game-modes/scoring';
import { defaultSettings, sanitizeSettings } from '@/settings/schema';
import { dailyChallenges, levelFrom, xpForLevel } from '@/statistics/progression';
import { buildRecord, compare, sanitizeSession, summarize } from '@/statistics/sessions';
import { SessionTracker } from '@/statistics/SessionTracker';
import { sanitizeProfile } from '@/stores/profileStore';

const meta = { mode: 'flick', env: 'range', weapon: 'sp46', difficulty: 'regular', input: 'mouse', duration: 60 } as const;
const session = (hits: number, shots: number, score: number, date: number) => {
  const t = new SessionTracker();
  for (let i = 0; i < shots; i++) t.shot(i < hits ? ({ head: false, offset: 0, target: null } as never) : null);
  t.score = score;
  return buildRecord(t, meta, date);
};

describe('sensibilité', () => {
  it('fait tourner exactement du bon angle', () => {
    const s = { ...defaultSettings().look, sensX: 10, sensY: 5 };
    const r = mouseToLook(1000, 1000, s, 0, 1);
    expect((-r.yaw * 180) / Math.PI).toBeCloseTo(66);
    expect((-r.pitch * 180) / Math.PI).toBeCloseTo(33);
    expect(mouseToLook(1000, 0, s, 1, 2).yaw).toBeCloseTo(r.yaw / 2);
  });
  it('convertit entre jeux sans perte et calcule les cm/360', () => {
    expect(convertSensitivity(1, 'cs', 'cod')).toBeCloseTo(3.333, 3);
    expect(convertSensitivity(convertSensitivity(0.4, 'valorant', 'cod'), 'cod', 'valorant')).toBeCloseTo(0.4);
    expect(cmPer360(6, 800)).toBeCloseTo(28.86, 1);
  });
  it('a des courbes de stick croissantes de 0 à 1 et une zone morte', () => {
    for (const c of ['standard', 'linear', 'dynamic'] as const) {
      expect(stickCurve(0, c)).toBe(0);
      expect(stickCurve(1, c)).toBeCloseTo(1);
      for (let v = 0; v < 1; v += 0.05) expect(stickCurve(v + 0.05, c)).toBeGreaterThan(stickCurve(v, c));
    }
    expect(deadzone(0.05, 0.02, 0.1).m).toBe(0);
  });
});

describe('scores', () => {
  it('récompense vitesse et centrage', () => {
    expect(killPoints(0, 1.5, 0)).toBe(250);
    expect(killPoints(2, 1.5, 1)).toBe(100);
    expect(reactionPoints(150)).toBe(1000);
    expect(reactionPoints(250)).toBe(800);
    expect(trackingPoints(1, 0)).toBe(100);
    expect(trackingPoints(1, 9)).toBe(200);
  });
  it('calcule les statistiques à partir des faits', () => {
    const a = session(3, 4, 100, 1000);
    const b = session(1, 6, 150, 2000);
    expect(a.accuracy).toBe(75);
    expect(summarize([a, b]).accuracy).toBeCloseTo(40);
    expect(compare([a, b], b)).toMatchObject({ previous: 1, best: 150, isRecord: true, delta: 50 });
    expect(session(0, 0, 0, 1).accuracy).toBeNull();
  });
});

describe('progression et sauvegarde', () => {
  it('place les niveaux aux bons paliers', () => {
    expect(levelFrom(0).level).toBe(1);
    expect(levelFrom(xpForLevel(4) - 1).level).toBe(3);
    expect(levelFrom(xpForLevel(4)).level).toBe(4);
  });
  it('tire des défis quotidiens stables', () => {
    expect(dailyChallenges('2026-12-25').map((c) => c.label)).toEqual(dailyChallenges('2026-12-25').map((c) => c.label));
    expect(new Set(dailyChallenges('2026-12-25').map((c) => c.mode)).size).toBe(3);
  });
  it('résiste aux fichiers corrompus', () => {
    const s = sanitizeSettings({ look: { sensX: 1e9, sensY: 'x' }, ui: { accent: 'red;}', widgets: [{ id: 'nope' }, { id: 'level', on: false }] } });
    expect(s.look.sensX).toBe(30);
    expect(s.look.sensY).toBe(defaultSettings().look.sensY);
    expect(s.ui.accent).toBe(defaultSettings().ui.accent);
    expect(s.ui.widgets).toHaveLength(defaultSettings().ui.widgets.length);
    expect(s.ui.widgets[0]).toEqual({ id: 'level', on: false });
    expect(sanitizeSession({ id: 'a', date: 1, mode: 'hack' })).toBeNull();
    expect(sanitizeProfile({ sessions: [null, 3, session(1, 1, 5, 9)] }).sessions).toHaveLength(1);
  });
});
