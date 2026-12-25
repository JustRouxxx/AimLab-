import { Lock, Save, Trash2 } from 'lucide-react';
import { Button, Panel, Segmented, Slider } from '@/components/ui';
import { useLaunch } from '@/components/widgets';
import { ENVIRONMENTS } from '@/environments/catalog';
import { DIFFICULTIES, getMode, MODES } from '@/game-modes';
import { useProgress } from '@/hooks/useProgress';
import { peers } from '@/statistics/sessions';
import { useProfile } from '@/stores/profileStore';
import { fmt } from '@/utils/format';
import { WEAPONS } from '@/weapons/catalog';

export default function Play() {
  const { loadout, setLoadout, sessions } = useProfile();
  const { unlocked } = useProgress();
  const { play, explore, env } = useLaunch();
  const mode = getMode(loadout.mode);
  const best = peers(sessions, loadout).reduce((a, s) => Math.max(a, s.score), 0);
  return (
    <div className="flex h-full flex-col">
      <div className="scroll grid min-h-0 flex-1 content-start gap-x-10 gap-y-6 px-[max(1rem,2.6vw)] py-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label="Modes d’entraînement" className="flex flex-col gap-px">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === mode.id} data-first={m.id === mode.id ? '' : undefined} onClick={() => setLoadout({ mode: m.id })} className={`px-4 py-2.5 text-left transition-colors duration-100 ${m.id === mode.id ? 'bg-text text-ink' : 'bg-panel hover:bg-raised'}`}>
              <span className="display block text-[1.35rem]">{m.name}</span>
              <span className={`text-[0.85rem] ${m.id === mode.id ? 'text-ink/70' : 'text-dim'}`}>{m.short}</span>
            </button>
          ))}
        </nav>
        <div className="min-w-0 space-y-6">
          <div>
            <h1 className="display text-5xl">{mode.name}</h1>
            <p className="mt-2 max-w-2xl text-[1.02rem] text-dim">{mode.rules}</p>
            <p className="mt-1.5 text-[0.95rem]">{mode.id === 'custom' ? 'Durée au choix' : `${mode.config.duration} secondes`}{best > 0 && <>. Meilleur score : <span className="num">{fmt(best)}</span></>}</p>
          </div>
          <section aria-label="Environnement">
            <h2 className="mb-2 text-sm font-semibold text-dim">Environnement</h2>
            <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
              {ENVIRONMENTS.map((e) => {
                const ok = unlocked(e.id);
                const on = e.id === env;
                return (
                  <button key={e.id} type="button" disabled={!ok} aria-pressed={on} onClick={() => setLoadout({ env: e.id })} className={`group relative overflow-hidden bg-panel text-left outline-offset-0 ${on ? 'shadow-[inset_0_-4px_0_var(--accent)]' : ''}`}>
                    <img src={`./previews/${e.id}.jpg`} alt="" className={`aspect-video w-full object-cover transition-opacity ${ok ? (on ? '' : 'opacity-65 group-hover:opacity-100') : 'opacity-25 grayscale'}`} />
                    <span className="block p-3 pb-4">
                      <span className="display flex items-center justify-between gap-2 text-lg">{e.name}{!ok && <Lock size={16} />}</span>
                      <span className="mt-1 block text-[0.82rem] leading-snug text-dim">{ok ? e.description : `Se débloque au niveau ${e.level}.`}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          <div className="grid gap-6 xl:grid-cols-2">
            {mode.id !== 'custom' && (
              <section>
                <h2 className="mb-2 text-sm font-semibold text-dim">Difficulté</h2>
                <Segmented label="Difficulté" value={loadout.difficulty} options={DIFFICULTIES.map((d) => ({ value: d.id, label: d.name }))} onChange={(difficulty) => setLoadout({ difficulty })} />
              </section>
            )}
            <section>
              <h2 className="mb-2 text-sm font-semibold text-dim">Arme</h2>
              <Segmented label="Arme" value={loadout.weapon} options={WEAPONS.map((w) => ({ value: w.id as string, label: w.name.split(' ')[0] }))} onChange={(weapon) => setLoadout({ weapon })} />
            </section>
          </div>
          {mode.id === 'custom' && <CustomEditor />}
        </div>
      </div>
      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-[max(1rem,2.6vw)] py-3">
        <Button onClick={explore}>Explorer sans cible</Button>
        <Button variant="primary" onClick={play}>Lancer l’entraînement</Button>
      </footer>
    </div>
  );
}

const n = (v: number, d = 1) => v.toFixed(d).replace('.', ',');

function CustomEditor() {
  const { custom: c, setCustom, presets, savePreset, removePreset } = useProfile();
  return (
    <Panel title="Vos règles">
      <div className="grid gap-x-10 xl:grid-cols-2">
        <Slider label="Nombre de cibles" min={1} max={12} step={1} value={c.count} display={`${c.count}`} onChange={(count) => setCustom({ count })} />
        <Slider label="Taille des cibles" min={0.06} max={0.8} step={0.02} value={c.size} display={`${Math.round(c.size * 200)} cm`} onChange={(size) => setCustom({ size })} />
        <Slider label="Vitesse" min={0} max={10} step={0.2} value={c.speed} display={`${n(c.speed)} m/s`} onChange={(speed) => setCustom({ speed })} />
        <Slider label="Durée de la session" min={15} max={300} step={15} value={c.duration} display={`${c.duration} s`} onChange={(duration) => setCustom({ duration })} />
        <Slider label="Distance minimale" min={3} max={40} step={1} value={c.distance[0]} display={`${c.distance[0]} m`} onChange={(v) => setCustom({ distance: [v, Math.max(v + 2, c.distance[1])] })} />
        <Slider label="Distance maximale" min={5} max={50} step={1} value={c.distance[1]} display={`${c.distance[1]} m`} onChange={(v) => setCustom({ distance: [Math.min(v - 2, c.distance[0]), v] })} />
        <Slider label="Durée de vie" help="À 0, la cible reste jusqu’à être touchée." min={0} max={10} step={0.25} value={c.lifetime} display={c.lifetime ? `${n(c.lifetime, 2)} s` : 'Illimitée'} onChange={(lifetime) => setCustom({ lifetime })} />
        <Slider label="Résistance" help="À 0, la cible est indestructible : exercice de suivi." min={0} max={10} step={1} value={c.health} display={c.health ? `${c.health} tir${c.health > 1 ? 's' : ''}` : 'Suivi'} onChange={(health) => setCustom({ health })} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Choice title="Trajectoire"><Segmented wrap label="Trajectoire" value={c.trajectory} onChange={(trajectory) => setCustom({ trajectory })} options={[{ value: 'static', label: 'Fixe' }, { value: 'strafe', label: 'Latérale' }, { value: 'orbit', label: 'Orbite' }, { value: 'wave', label: 'Vague' }, { value: 'erratic', label: 'Imprévisible' }]} /></Choice>
        <Choice title="Apparition"><Segmented label="Apparition" value={c.spawn} onChange={(spawn) => setCustom({ spawn })} options={[{ value: 'cluster', label: 'Groupée' }, { value: 'random', label: 'Aléatoire' }, { value: 'wide', label: 'Large' }]} /></Choice>
        <Choice title="Forme"><Segmented label="Forme" value={c.shape} onChange={(shape) => setCustom({ shape })} options={[{ value: 'sphere', label: 'Sphère' }, { value: 'human', label: 'Silhouette' }]} /></Choice>
        <Choice title="Préréglages">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <span key={p.id} className="flex bg-raised">
                <button type="button" className="h-10 px-3 text-[0.9rem] font-semibold hover:bg-text hover:text-ink" onClick={() => setCustom(p.config)}>{p.name}</button>
                <button type="button" aria-label={`Supprimer ${p.name}`} className="grid w-9 place-items-center text-dim hover:text-text" onClick={() => removePreset(p.id)}><Trash2 size={15} /></button>
              </span>
            ))}
            <Button className="h-10!" onClick={() => savePreset(`Préréglage ${presets.length + 1}`)}><Save size={16} /> Enregistrer</Button>
          </div>
        </Choice>
      </div>
    </Panel>
  );
}

const Choice = ({ title, children }: { title: string; children: React.ReactNode }) => <div><h3 className="mb-2 text-[0.95rem]">{title}</h3>{children}</div>;
