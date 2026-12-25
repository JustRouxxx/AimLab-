import { useMemo, useState } from 'react';
import { LineChart } from '@/components/LineChart';
import { Button, Empty, Panel, Segmented, Stat } from '@/components/ui';
import { getEnvironment } from '@/environments/catalog';
import { DIFFICULTIES, getMode, MODES, type ModeId } from '@/game-modes';
import { summarize } from '@/statistics/sessions';
import { useProfile } from '@/stores/profileStore';
import { useUi } from '@/stores/uiStore';
import { dateTime, day, fmt, ms, pct, playtime } from '@/utils/format';

type Filter = ModeId | 'all';

export default function Stats() {
  const all = useProfile((s) => s.sessions);
  const go = useUi((s) => s.go);
  const [mode, setMode] = useState<Filter>('all');
  const [limit, setLimit] = useState(20);
  const list = useMemo(() => all.filter((s) => mode === 'all' || s.mode === mode), [all, mode]);
  const sum = summarize(list);
  const recent = list.slice(-40);
  const series = (pick: (s: (typeof list)[number]) => number | null) => recent.flatMap((s) => {
    const v = pick(s);
    return v === null ? [] : [{ label: day(s.date), value: v }];
  });
  const charts = [
    // Des scores de modes différents ne se comparent pas : la courbe attend un filtre.
    ...(mode === 'all' ? [] : [{ title: 'Score par session', data: series((s) => s.score), format: fmt }]),
    { title: 'Précision des tirs', data: series((s) => s.accuracy), format: (v: number) => `${Math.round(v)} %` },
    { title: 'Temps passé sur la cible', data: series((s) => s.tracking), format: (v: number) => `${Math.round(v)} %` },
    { title: 'Temps de réaction moyen', data: series((s) => s.reaction), format: (v: number) => `${fmt(v)} ms` },
  ].filter((c) => c.data.length > 0);

  return (
    <div className="scroll h-full space-y-5 px-[max(1rem,2.6vw)] py-6">
      <h1 className="display text-5xl">Statistiques</h1>
      <Segmented<Filter> wrap label="Mode" value={mode} onChange={setMode} options={[{ value: 'all', label: 'Tous les modes' }, ...MODES.map((m) => ({ value: m.id, label: m.name }))]} />
      {!list.length ? (
        <Panel><Empty>Aucune session {mode === 'all' ? 'enregistrée' : 'dans ce mode'}. Jouez une fois et vos résultats s’afficheront ici.</Empty><Button className="self-start" onClick={() => go('play')}>Choisir un entraînement</Button></Panel>
      ) : (
        <>
          <Panel>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4 xl:grid-cols-7">
              <Stat label="Précision" value={pct(sum.accuracy)} />
              <Stat label="Temps sur cible" value={pct(sum.tracking)} />
              <Stat label="Réaction moyenne" value={ms(sum.reaction && Math.round(sum.reaction))} />
              <Stat label="Tirs réussis" value={fmt(sum.hits)} />
              <Stat label="Tirs manqués" value={fmt(sum.shots - sum.hits)} />
              <Stat label="Sessions" value={fmt(sum.count)} />
              <Stat label="Temps de jeu" value={playtime(sum.time)} />
            </div>
          </Panel>
          <div className="grid gap-2.5 xl:grid-cols-2">
            {charts.map((c) => <Panel key={c.title} title={c.title}><LineChart name={c.title} data={c.data} format={c.format} /></Panel>)}
          </div>
          <Panel title="Historique">
            <div className="overflow-x-auto">
              <table className="w-full min-w-3xl text-left text-[0.92rem]">
                <thead className="text-dim"><tr>{['Date', 'Mode', 'Lieu', 'Difficulté', 'Score', 'Précision', 'Sur cible', 'Réaction', 'Tirs'].map((h, i) => <th key={h} className={`py-2 pr-4 font-medium ${i > 3 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
                <tbody>
                  {[...list].reverse().slice(0, limit).map((s) => (
                    <tr key={s.id} className="border-t border-line">
                      <td className="py-2 pr-4 text-dim">{dateTime(s.date)}</td>
                      <td className="pr-4">{getMode(s.mode).name}</td>
                      <td className="pr-4 text-dim">{getEnvironment(s.env).name}</td>
                      <td className="pr-4 text-dim">{s.mode === 'custom' ? '—' : DIFFICULTIES.find((d) => d.id === s.difficulty)?.name}</td>
                      <td className="num pr-4 text-right">{fmt(s.score)}</td>
                      <td className="num pr-4 text-right">{pct(s.accuracy)}</td>
                      <td className="num pr-4 text-right">{pct(s.tracking)}</td>
                      <td className="num pr-4 text-right">{ms(s.reaction)}</td>
                      <td className="num pr-4 text-right">{s.hits}/{s.shots}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {list.length > limit && <Button className="mt-3 self-start" onClick={() => setLimit(limit + 40)}>Afficher plus de sessions</Button>}
          </Panel>
        </>
      )}
    </div>
  );
}
