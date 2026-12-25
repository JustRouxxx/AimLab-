import { useMemo } from 'react';
import { ENVIRONMENTS } from '@/environments/catalog';
import { levelFrom, totalXp } from '@/statistics/progression';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';

export function useProgress() {
  const sessions = useProfile((s) => s.sessions);
  const bonus = useProfile((s) => s.bonusXp);
  const all = useSettings((s) => s.settings.ui.unlockAll);
  return useMemo(() => {
    const xp = totalXp(sessions, bonus);
    const l = levelFrom(xp);
    return { ...l, xp, unlocked: (id: string) => all || (ENVIRONMENTS.find((e) => e.id === id)?.level ?? 1) <= l.level };
  }, [sessions, bonus, all]);
}
