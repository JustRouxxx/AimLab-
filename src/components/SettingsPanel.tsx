import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { cmPer360, convertSensitivity, GAMES, type GameId } from '@/controls/sensitivity';
import { createBackup, download, restoreBackup } from '@/services/backup';
import { FIELDS, type Section } from '@/settings/schema';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { dayKey } from '@/statistics/progression';
import { Button, Segmented, Slider, Swatches, Toggle } from './ui';
import { WidgetEditor } from './WidgetEditor';

type Tab = Section | 'data';
const SECTIONS: { id: Tab; label: string }[] = [
  { id: 'look', label: 'Souris' },
  { id: 'gamepad', label: 'Manette' },
  { id: 'camera', label: 'Caméra' },
  { id: 'movement', label: 'Déplacement' },
  { id: 'gameplay', label: 'Tir et viseur' },
  { id: 'graphics', label: 'Graphismes' },
  { id: 'audio', label: 'Audio' },
  { id: 'ui', label: 'Interface' },
  { id: 'data', label: 'Données' },
];

const ACCENTS = [
  { hex: '#e5383b', name: 'Rouge' }, { hex: '#e8762c', name: 'Orange' }, { hex: '#c9a227', name: 'Ocre' }, { hex: '#4f9d69', name: 'Vert' }, { hex: '#3e8ed0', name: 'Bleu' },
];
const TARGETS = [
  { hex: '#ff4a3d', name: 'Rouge' }, { hex: '#ff9f1c', name: 'Orange' }, { hex: '#ffe14d', name: 'Jaune' }, { hex: '#3ddc84', name: 'Vert' }, { hex: '#35c9ff', name: 'Cyan' }, { hex: '#e05cff', name: 'Magenta' },
];
const CROSS = [
  { hex: '#f4f6f7', name: 'Blanc' }, { hex: '#3ddc84', name: 'Vert' }, { hex: '#35c9ff', name: 'Cyan' }, { hex: '#ffe14d', name: 'Jaune' }, { hex: '#ff4a3d', name: 'Rouge' },
];

const show = (v: number, step: number) => v.toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : 2).replace('.', ',');

/** Tous les réglages. Utilisé tel quel dans la page dédiée et dans la pause. */
export function SettingsPanel({ initial = 'look', only }: { initial?: Tab; only?: Tab[] }) {
  const [tab, setTab] = useState<Tab>(initial);
  const list = only ? SECTIONS.filter((s) => only.includes(s.id)) : SECTIONS;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row md:gap-8">
      <nav aria-label="Catégories de réglages" className="flex shrink-0 gap-px overflow-x-auto md:w-48 md:flex-col md:overflow-visible">
        {list.map((s) => (
          <button key={s.id} type="button" aria-current={s.id === tab} onClick={() => setTab(s.id)} className={`display h-11 shrink-0 px-4 text-left text-lg transition-colors duration-100 ${s.id === tab ? 'bg-text text-ink' : 'text-dim hover:text-text'}`}>
            {s.label}
          </button>
        ))}
      </nav>
      <div className="scroll min-h-0 max-w-3xl flex-1 pr-3 pb-8">{tab === 'data' ? <DataTab /> : <Fields key={tab} section={tab} />}</div>
    </div>
  );
}

function Fields({ section }: { section: Section }) {
  const values = useSettings((s) => s.settings[section]) as unknown as Record<string, number | boolean | string>;
  const set = useSettings((s) => s.set);
  const reset = useSettings((s) => s.reset);
  const patch = (k: string, v: unknown) => set(section, { [k]: v } as never);
  return (
    <>
      {FIELDS[section].map((f) => {
        const v = values[f.key];
        if (f.kind === 'slider')
          return (
            <Slider key={f.key} label={f.label} help={f.help} min={f.min} max={f.max} step={f.step} value={v as number} onChange={(n) => patch(f.key, n)}
              display={f.percent ? `${Math.round((v as number) * 100)} %` : `${show(v as number, f.step)}${f.unit ? (f.unit === '°' ? '°' : ` ${f.unit}`) : ''}`} />
          );
        if (f.kind === 'toggle') return <Toggle key={f.key} label={f.label} help={f.help} value={v as boolean} onChange={(b) => patch(f.key, b)} />;
        return (
          <div key={f.key} className="border-b border-line py-3">
            <div className="mb-2 text-[0.95rem]">{f.label}</div>
            <Segmented label={f.label} value={v as string} options={f.options} onChange={(o) => patch(f.key, o)} />
          </div>
        );
      })}
      {section === 'look' && <Converter />}
      {section === 'gameplay' && (
        <>
          <Swatches label="Couleur du viseur" value={values.crosshairColor as string} colors={CROSS} onChange={(c) => patch('crosshairColor', c)} />
          <Swatches label="Couleur des cibles" value={values.targetColor as string} colors={TARGETS} onChange={(c) => patch('targetColor', c)} />
        </>
      )}
      {section === 'ui' && (
        <>
          <Swatches label="Couleur d’accent" value={values.accent as string} colors={ACCENTS} onChange={(c) => patch('accent', c)} />
          <WidgetEditor />
        </>
      )}
      {section === 'graphics' && <p className="mt-3 text-[0.85rem] text-dim">La qualité et le mode performance s’appliquent au prochain lancement.</p>}
      <Button variant="quiet" className="mt-4 -ml-3" onClick={() => reset(section)}><RotateCcw size={16} /> Rétablir les valeurs par défaut</Button>
    </>
  );
}

function Converter() {
  const look = useSettings((s) => s.settings.look);
  const set = useSettings((s) => s.set);
  const [game, setGame] = useState<GameId>('cs');
  const current = convertSensitivity(look.sensX, 'cod', game);
  const [text, setText] = useState<string | null>(null);
  const typed = Number((text ?? '').replace(',', '.'));
  const valid = text !== null && typed > 0;
  const cm = cmPer360(look.sensX * look.cursorSpeed, look.dpi);
  return (
    <section className="mt-6 bg-panel p-4">
      <h3 className="mb-1 font-semibold">Convertir depuis un autre jeu</h3>
      <p className="mb-3 text-[0.85rem] text-dim">
        Réglage actuel : <span className="num text-text">{cm.toFixed(1).replace('.', ',')} cm</span> pour un tour complet.
      </p>
      <Segmented wrap label="Jeu d’origine" value={game} options={GAMES.map((g) => ({ value: g.id, label: g.name.split(' (')[0] }))} onChange={(g) => { setGame(g); setText(null); }} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-3 text-[0.95rem]">
          Sensibilité dans ce jeu
          <input inputMode="decimal" className="num h-11 w-28 bg-raised px-3 text-lg" value={text ?? current.toFixed(3).replace('.', ',')} onChange={(e) => setText(e.target.value)} />
        </label>
        <Button
          disabled={!valid}
          onClick={() => {
            const v = Math.min(30, Math.max(0.5, convertSensitivity(typed, game, 'cod')));
            set('look', { sensX: Number(v.toFixed(2)), sensY: Number(v.toFixed(2)) });
            setText(null);
          }}
        >
          Appliquer
        </Button>
      </div>
    </section>
  );
}

function DataTab() {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const count = useProfile((s) => s.sessions.length);
  const clear = useProfile((s) => s.clear);
  return (
    <div className="space-y-6">
      <section>
        <h3 className="font-semibold">Exporter</h3>
        <p className="mt-1 mb-3 text-[0.9rem] text-dim">Vos données restent sur cet appareil. Exportez-les pour les retrouver ailleurs.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => download(`vantage-sauvegarde-${dayKey()}.json`, createBackup({ settings: true, profile: true }))}><Download size={18} /> Tout exporter</Button>
          <Button onClick={() => download(`vantage-reglages-${dayKey()}.json`, createBackup({ settings: true, profile: false }))}><Download size={18} /> Réglages seuls</Button>
        </div>
      </section>
      <section>
        <h3 className="font-semibold">Importer</h3>
        <p className="mt-1 mb-3 text-[0.9rem] text-dim">Les sessions importées s’ajoutent aux vôtres, sans doublon. Les réglages sont remplacés.</p>
        <input
          ref={file} type="file" accept="application/json,.json" className="hidden" data-nonav
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setMsg({ ok: true, text: restoreBackup(await f.text(), true) });
            } catch (err) {
              setMsg({ ok: false, text: (err as Error).message });
            }
          }}
        />
        <Button onClick={() => file.current?.click()}><Upload size={18} /> Choisir un fichier</Button>
        {msg && <p role="status" className="mt-3 text-[0.95rem]">{msg.ok ? msg.text : `Import impossible. ${msg.text}`}</p>}
      </section>
      <section>
        <h3 className="font-semibold">Effacer l’historique</h3>
        <p className="mt-1 mb-3 text-[0.9rem] text-dim">{count} session(s) enregistrée(s). L’effacement est définitif : exportez d’abord.</p>
        {confirm ? (
          <div className="flex gap-2">
            <Button variant="primary" className="h-11! text-base!" onClick={() => { clear(); setConfirm(false); }}>Effacer définitivement</Button>
            <Button onClick={() => setConfirm(false)}>Annuler</Button>
          </div>
        ) : (
          <Button disabled={!count} onClick={() => setConfirm(true)}><Trash2 size={18} /> Effacer l’historique</Button>
        )}
      </section>
    </div>
  );
}
