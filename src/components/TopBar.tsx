import { Logo } from './Logo';
import { TABS, useUi } from '@/stores/uiStore';

export function TopBar() {
  const { page, go } = useUi();
  return (
    <header className="flex shrink-0 items-center gap-4 border-b border-line px-[max(1rem,2.6vw)] md:gap-10">
      <button type="button" aria-label="Accueil" onClick={() => go('home')} className="py-3"><Logo /></button>
      <nav aria-label="Navigation principale" className="flex min-w-0 flex-1 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={page === t.id ? 'page' : undefined} onClick={() => go(t.id)} className={`display relative h-15 shrink-0 px-4 text-lg transition-colors ${page === t.id ? 'text-text' : 'text-dim hover:text-text'}`}>
            {t.label}
            {page === t.id && <span className="absolute inset-x-4 bottom-0 h-[3px] bg-accent" />}
          </button>
        ))}
      </nav>
    </header>
  );
}
