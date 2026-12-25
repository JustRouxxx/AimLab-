import { Check, Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, Empty, Meter, Panel, Segmented, Slider } from '@/components/ui';
import { ChallengeList } from '@/components/widgets';
import { ENVIRONMENTS } from '@/environments/catalog';
import { DIFFICULTIES, getMode, MODES, type ModeId } from '@/game-modes';
import { useProgress } from '@/hooks/useProgress';
import { GOAL_LABEL, goalProgress, records, type GoalMetric } from '@/statistics/progression';
import { useProfile } from '@/stores/profileStore';
import { day, fmt } from '@/utils/format';

const RANGE: Record<GoalMetric, [min: number, max: number, step: number, start: number]> = {
  score: [500, 20000, 500, 5000], accuracy: [30, 100, 1, 75], tracking: [10, 95, 1, 50], reaction: [150, 1200, 10, 350], sessions: [1, 100, 1, 10],
};

export default function Progress() {
  const p = useProgress();
  const { sessions, goals, addGoal, removeGoal } = useProfile();
  const [mode, setMode] = useState<ModeId>('flick');
  const [metric, setMetric] = useState<GoalMetric>('score');
  const [target, setTarget] = useState(RANGE.score[3]);
  const [min, max, step] = RANGE[metric];
  return (
    <div className="scroll h-full space-y-2.5 px-[max(1rem,2.6vw)] py-6">
      <div className="mb-6 flex flex-wrap items-end gap-x-10 gap-y-4">
        <h1 className="display text-5xl">Niveau {p.level}</h1>
        <div className="min-w-64 flex-1 pb-1">
          <div className="mb-1.5 flex justify-between text-[0.9rem] text-dim"><span>{fmt(p.xp)} XP au total</span><span>Encore {fmt(p.need - p.into)} XP</span></div>
          <Meter value={p.into} max={p.need} label="Progression du niveau" />
        </div>
      </div>
      <div className="grid gap-2.5 lg:grid-cols-3">
        <Panel title="Défis du jour"><ChallengeList /></Panel>
        <Panel title="Environnements">
          <ul className="divide-y divide-line">
            {ENVIRONMENTS.map((e) => (
              <li key={e.id} className="flex items-center justify-between py-2.5">
                <span className={p.unlocked(e.id) ? '' : 'text-dim'}>{e.name}</span>
                <span className="flex items-center gap-1.5 text-[0.85rem] text-dim">{p.unlocked(e.id) ? <><Check size={15} /> Débloqué</> : <><Lock size={15} /> Niveau {e.level}</>}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Records personnels">
          <ul className="divide-y divide-line">
            {records(sessions).map(({ mode: m, best }) => (
              <li key={m.id} className="flex items-baseline gap-3 py-2">
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                {best ? <><span className="text-[0.8rem] text-dim">{DIFFICULTIES.find((d) => d.id === best.difficulty)?.name}, {day(best.date)}</span><span className="num">{fmt(best.score)}</span></> : <span className="text-dim">—</span>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="Objectifs personnels">
        {goals.length ? (
          <ul className="mb-5 grid gap-x-8 gap-y-4 lg:grid-cols-2">
            {goals.map((g) => {
              const r = goalProgress(g, sessions);
              const text = `${getMode(g.mode).name} : ${GOAL_LABEL[g.metric].toLowerCase()} ${fmt(g.target)}`;
              return (
                <li key={g.id} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="mb-1.5 flex justify-between gap-3 text-[0.92rem]"><span>{text}</span><span className="flex items-center gap-1 text-dim">{r.done ? <><Check size={15} /> Atteint</> : `Actuel : ${r.value ? fmt(r.value) : '—'}`}</span></div>
                    <Meter value={r.done ? 1 : g.metric === 'reaction' ? (r.value ? g.target / r.value : 0) : r.value / g.target} max={1} label={text} />
                  </div>
                  <button type="button" aria-label={`Supprimer l’objectif ${text}`} className="grid h-10 w-10 place-items-center text-dim hover:text-text" onClick={() => removeGoal(g.id)}><Trash2 size={17} /></button>
                </li>
              );
            })}
          </ul>
        ) : <Empty>Fixez un cap : un score, une précision ou un nombre de sessions.</Empty>}
        <div className="space-y-3 border-t border-line pt-4">
          <Segmented wrap label="Mode" value={mode} onChange={setMode} options={MODES.map((m) => ({ value: m.id, label: m.name }))} />
          <Segmented<GoalMetric> wrap label="Mesure" value={metric} onChange={(m) => { setMetric(m); setTarget(RANGE[m][3]); }} options={Object.entries(GOAL_LABEL).map(([value, label]) => ({ value: value as GoalMetric, label }))} />
          <Slider label="Valeur à atteindre" min={min} max={max} step={step} value={target} display={fmt(target)} onChange={setTarget} />
          <Button onClick={() => addGoal({ mode, metric, target })}><Plus size={18} /> Ajouter l’objectif</Button>
        </div>
      </Panel>
    </div>
  );
}
