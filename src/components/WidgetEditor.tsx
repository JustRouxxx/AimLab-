import { Reorder } from 'framer-motion';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical } from 'lucide-react';
import type { WidgetId } from '@/settings/schema';
import { useSettings } from '@/stores/settingsStore';

export const WIDGET_NAMES: Record<WidgetId, string> = {
  quick: 'Lancement rapide', stats: 'Statistiques personnelles', sessions: 'Dernières sessions', challenges: 'Défis du jour', level: 'Niveau', environment: 'Environnement choisi',
};

/** Ordre et visibilité des modules : glisser-déposer, ou flèches à la manette. */
export function WidgetEditor() {
  const widgets = useSettings((s) => s.settings.ui.widgets);
  const set = useSettings((s) => s.set);
  const save = (w: typeof widgets) => set('ui', { widgets: w });
  const swap = (i: number, j: number) => {
    const w = [...widgets];
    [w[i], w[j]] = [w[j], w[i]];
    save(w);
  };
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-[0.95rem]">Modules de l’accueil</h3>
      <Reorder.Group axis="y" values={widgets} onReorder={save} className="space-y-px">
        {widgets.map((w, i) => (
          <Reorder.Item key={w.id} value={w} className="flex h-12 cursor-grab items-center gap-3 bg-raised pr-1 pl-3 active:cursor-grabbing">
            <GripVertical size={16} className="text-faint" aria-hidden />
            <span className={`flex-1 text-[0.95rem] ${w.on ? '' : 'text-faint'}`}>{WIDGET_NAMES[w.id]}</span>
            <IconButton label={`Monter ${WIDGET_NAMES[w.id]}`} disabled={i === 0} onClick={() => swap(i, i - 1)}><ArrowUp size={18} /></IconButton>
            <IconButton label={`Descendre ${WIDGET_NAMES[w.id]}`} disabled={i === widgets.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown size={18} /></IconButton>
            <IconButton label={`${w.on ? 'Masquer' : 'Afficher'} ${WIDGET_NAMES[w.id]}`} onClick={() => save(widgets.map((x) => (x.id === w.id ? { ...x, on: !x.on } : x)))}>{w.on ? <Eye size={18} /> : <EyeOff size={18} />}</IconButton>
          </Reorder.Item>
        ))}
      </Reorder.Group>
    </div>
  );
}

function IconButton({ label, ...p }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} className="grid h-10 w-10 place-items-center text-dim hover:text-text disabled:opacity-25" {...p} />;
}
