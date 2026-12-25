import { Check, Trophy } from 'lucide-react';
import { getEnvironment } from '@/environments/catalog';
import { DIFFICULTIES, getMode } from '@/game-modes';
import { sessionXp } from '@/statistics/progression';
import { compare, type SessionRecord } from '@/statistics/sessions';
import { useProfile } from '@/stores/profileStore';
import { useUi } from '@/stores/uiStore';
import { clock, fmt, ms, pct, playtime, signed } from '@/utils/format';
import { LineChart } from './LineChart';
import { Button, Stat } from './ui';

/** Bilan de fin de session, calculé sur les faits enregistrés. */
export function Results({ record: r, completed }: { record: SessionRecord; completed: string[] }) {
  const sessions = useProfile((s) => s.sessions);
  const { game, launch, quit, go } = useUi();
  const c = compare(sessions, r);
  const mode = getMode(r.mode);
  const timeline = [{ label: '0:00', value: 0 }, ...r.timeline.map((value, i) => ({ label: clock(i + 1), value }))];
  return (
    <div data-scope className="scroll absolute inset-0 z-20 bg-ink/88 px-[max(1.25rem,6vw)] py-[max(1.25rem,5vh)]">
      <p className="text-dim">{mode.name}, {getEnvironment(r.env).name}{r.mode !== 'custom' && `, ${DIFFICULTIES.find((d) => d.id === r.difficulty)!.name}`}</p>
      <div className="mt-1 flex flex-wrap items-end gap-x-8 gap-y-2">
        <h1 className="display num text-[clamp(4rem,11vw,8.5rem)] leading-[0.85]!">{fmt(r.score)}</h1>
        <div className="pb-2">
          {c.isRecord && <p className="display flex items-center gap-2 text-2xl"><Trophy size={22} className="text-accent" /> {c.previous ? 'Nouveau record' : 'Premier score enregistré'}</p>}
          <p className="text-dim">{c.delta !== null ? `${signed(c.delta)} par rapport à ${c.previous > 1 ? `la moyenne de vos ${Math.min(5, c.previous)} dernières sessions` : 'votre dernière session'}` : 'Rejouez ce mode pour suivre votre évolution.'}</p>
        </div>
      </div>
      <div className="mt-8 grid max-w-5xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        <Stat label="Précision" value={pct(r.accuracy)} />
        <Stat label="Tirs réussis" value={fmt(r.hits)} />
        <Stat label="Tirs manqués" value={fmt(r.shots - r.hits)} />
        {r.tracking !== null ? <Stat label="Temps sur la cible" value={pct(r.tracking)} /> : <Stat label={r.mode === 'switching' ? 'Transfert moyen' : 'Réaction moyenne'} value={ms(r.reaction)} />}
        <Stat label="Meilleur score" value={fmt(c.best)} />
        <Stat label="Éliminations" value={fmt(r.kills)} />
        <Stat label="Meilleure série" value={fmt(r.bestCombo)} />
        <Stat label="Temps de session" value={playtime(r.duration)} />
      </div>
      <div className="mt-7 max-w-5xl">
        <h2 className="mb-2 text-sm font-semibold text-dim">Score au fil de la session</h2>
        <LineChart name="Score au fil de la session" data={timeline} format={fmt} height={150} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button variant="primary" data-first onClick={() => launch(game!)}>Rejouer</Button>
        <Button onClick={() => { quit(); go('play'); }}>Changer d’entraînement</Button>
        <Button onClick={() => { quit(); go('stats'); }}>Voir les statistiques</Button>
        <Button data-back variant="quiet" onClick={() => { quit(); go('home'); }}>Accueil</Button>
        <span className="num ml-auto text-dim">+{fmt(sessionXp(r))} XP</span>
      </div>
      {completed.map((l) => <p key={l} className="mt-3 flex items-center gap-2"><Check size={18} /> Défi réussi. {l}</p>)}
    </div>
  );
}
