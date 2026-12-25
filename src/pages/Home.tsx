import { SlidersHorizontal } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useLaunch, WIDGETS } from '@/components/widgets';
import { WidgetEditor } from '@/components/WidgetEditor';
import { Button, Segmented } from '@/components/ui';
import type { HomeLayout } from '@/settings/schema';
import { useSettings } from '@/stores/settingsStore';
import { useUi, type Page } from '@/stores/uiStore';
import { useState } from 'react';

export default function Home() {
  const go = useUi((s) => s.go);
  const { ui } = useSettings((s) => s.settings);
  const set = useSettings((s) => s.set);
  const { env, explore } = useLaunch();
  const [edit, setEdit] = useState(false);
  const menu: { label: string; act: () => void }[] = [
    { label: 'Exploration libre', act: explore },
    ...(['armory', 'stats', 'progress', 'settings'] as Page[]).map((p) => ({ label: { armory: 'Armurerie', stats: 'Statistiques', progress: 'Progression', settings: 'Réglages' }[p as 'armory'], act: () => go(p) })),
  ];
  const focus = ui.layout === 'focus';
  return (
    <div className="relative h-full">
      <img src={`./previews/${env}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-ink/62" />
      <div className={`relative overflow-y-auto lg:overflow-hidden flex h-full flex-col gap-8 px-[max(1.25rem,4.5vw)] py-[max(1.25rem,5vh)] lg:flex-row lg:justify-between ${ui.layout === 'inverse' ? 'lg:flex-row-reverse' : ''}`}>
        <div className="flex shrink-0 flex-col justify-between gap-8">
          <Logo size="lg" />
          <nav aria-label="Menu principal" className="flex flex-col items-start">
            <button type="button" data-first onClick={() => go('play')} className="display mb-3 bg-accent px-6 py-3 text-7xl text-white transition-[filter] hover:brightness-110">Play</button>
            {menu.map((m) => (
              <button key={m.label} type="button" onClick={m.act} className="display px-1.5 py-1.5 text-[1.9rem] text-text/80 transition-colors hover:bg-text hover:text-ink focus:bg-text focus:text-ink">{m.label}</button>
            ))}
          </nav>
          <Button variant="quiet" className="self-start -ml-3" onClick={() => setEdit(true)}><SlidersHorizontal size={18} /> Personnaliser l’accueil</Button>
        </div>
        {!focus && (
          <div className="scroll w-full shrink-0 lg:-m-1 lg:flex lg:max-h-full lg:w-[25.5rem] lg:flex-col lg:p-1">
            {/* my-auto centre la colonne si elle tient, et la laisse défiler sinon. */}
            <div className="flex flex-col gap-2.5 lg:my-auto">
            {ui.widgets.filter((w) => w.on).map((w) => {
              const W = WIDGETS[w.id];
              return <W key={w.id} />;
            })}
            </div>
          </div>
        )}
      </div>
      {edit && (
        <div data-scope role="dialog" aria-label="Personnaliser l’accueil" className="absolute inset-0 z-20 grid place-items-center bg-ink/75 p-4">
          <div className="scroll max-h-full w-full max-w-lg bg-panel p-6">
            <h2 className="display mb-4 text-3xl">Personnaliser l’accueil</h2>
            <Segmented<HomeLayout> label="Disposition" value={ui.layout} onChange={(layout) => set('ui', { layout })} options={[{ value: 'standard', label: 'Menu à gauche' }, { value: 'inverse', label: 'Menu à droite' }, { value: 'focus', label: 'Menu seul' }]} />
            <WidgetEditor />
            <Button data-back data-first className="mt-5 w-full" onClick={() => setEdit(false)}>Terminer</Button>
          </div>
        </div>
      )}
    </div>
  );
}
