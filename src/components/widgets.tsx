import { Check, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { getEnvironment } from '@/environments/catalog';
import { DIFFICULTIES, getMode } from '@/game-modes';
import { useProgress } from '@/hooks/useProgress';
import type { WidgetId } from '@/settings/schema';
import { challengeProgress, dailyChallenges } from '@/statistics/progression';
import { summarize } from '@/statistics/sessions';
import { useProfile } from '@/stores/profileStore';
import { useUi } from '@/stores/uiStore';
import { dateTime, fmt, ms, pct, playtime } from '@/utils/format';
import { getWeapon } from '@/weapons/catalog';
import { Empty, Meter, Panel, Stat } from './ui';

export function useLaunch() {
  const { loadout, custom } = useProfile();
  const launch = useUi((s) => s.launch);
  const { unlocked } = useProgress();
  const env = unlocked(loadout.env) ? loadout.env : 'range';
  return {
    env,
    play: () => launch({ ...loadout, env, custom }),
    explore: () => launch({ mode: null, env, weapon: loadout.weapon, difficulty: loadout.difficulty }),
  };
}

function Quick() {
  const l = useProfile((s) => s.loadout);
  const { play, env } = useLaunch();
  const mode = getMode(l.mode);
  return (
    <button type="button" onClick={play} className="group flex w-full items-center gap-4 bg-panel/92 p-4 text-left transition-colors hover:bg-raised">
      <span className="grid h-12 w-12 shrink-0 place-items-center bg-accent text-white"><Play size={22} fill="currentColor" /></span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-dim">Reprendre l’entraînement</span>
        <span className="display block truncate text-2xl">{mode.name}</span>
        <span className="block truncate text-[0.85rem] text-dim">{getEnvironment(env).name}, {DIFFICULTIES.find((d) => d.id === l.difficulty)!.name}, {getWeapon(l.weapon).name}</span>
      </span>
    </button>
  );
}

function Stats() {
  const s = summarize(useProfile((p) => p.sessions));
  return (
    <Panel title="Statistiques personnelles">
      {s.count ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Stat label="Précision" value={pct(s.accuracy)} />
          <Stat label="Réaction moyenne" value={ms(s.reaction && Math.round(s.reaction))} />
          <Stat label="Sessions" value={fmt(s.count)} />
          <Stat label="Temps de jeu" value={playtime(s.time)} />
        </div>
      ) : <Empty>Vos chiffres apparaîtront après une première session.</Empty>}
    </Panel>
  );
}

function Sessions() {
  const list = useProfile((p) => p.sessions).slice(-3).reverse();
  return (
    <Panel title="Dernières sessions">
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((s) => (
            <li key={s.id} className="flex items-baseline gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-[0.95rem]">{getMode(s.mode).name}</span>
              <span className="text-[0.8rem] text-dim">{dateTime(s.date)}</span>
              <span className="num w-16 text-right">{fmt(s.score)}</span>
            </li>
          ))}
        </ul>
      ) : <Empty>Aucune session pour l’instant.</Empty>}
    </Panel>
  );
}

export function ChallengeList() {
  const sessions = useProfile((s) => s.sessions);
  const claimed = useProfile((s) => s.claimed);
  return (
    <ul className="space-y-3">
      {dailyChallenges().map((c) => {
        const v = challengeProgress(c, sessions);
        const done = claimed.includes(c.id) || v >= c.goal;
        return (
          <li key={c.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.9rem]">
              <span>{c.label}</span>
              <span className="flex shrink-0 items-center gap-1 text-[0.8rem] text-dim">{done ? <><Check size={14} /> Réussi</> : `+${c.xp} XP`}</span>
            </div>
            <Meter value={done ? c.goal : v} max={c.goal} label={c.label} />
          </li>
        );
      })}
    </ul>
  );
}

function Level() {
  const p = useProgress();
  return (
    <Panel title="Niveau">
      <div className="flex items-end gap-4">
        <span className="display num text-5xl">{p.level}</span>
        <div className="flex-1 pb-1">
          <div className="mb-1.5 text-right text-[0.8rem] text-dim">{fmt(p.into)} / {fmt(p.need)} XP</div>
          <Meter value={p.into} max={p.need} label="Progression du niveau" />
        </div>
      </div>
    </Panel>
  );
}

function Environment() {
  const { env, explore } = useLaunch();
  const e = getEnvironment(env);
  return (
    <button type="button" onClick={explore} className="relative block h-36 w-full overflow-hidden bg-panel text-left">
      <img src={`./previews/${e.id}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <span className="absolute inset-x-0 bottom-0 bg-ink/80 px-4 py-2.5"><span className="display block text-xl">{e.name}</span><span className="text-[0.85rem] text-dim">Explorer librement</span></span>
    </button>
  );
}

const Challenges = () => <Panel title="Défis du jour"><ChallengeList /></Panel>;

export const WIDGETS: Record<WidgetId, () => ReactNode> = { quick: Quick, stats: Stats, sessions: Sessions, challenges: Challenges, level: Level, environment: Environment };
