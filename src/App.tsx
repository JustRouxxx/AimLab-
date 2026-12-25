import { AnimatePresence, domAnimation, LazyMotion, m, MotionConfig } from 'framer-motion';
import { lazy, Suspense, useEffect } from 'react';
import { TopBar } from '@/components/TopBar';
import { useNavigation } from '@/hooks/useNavigation';
import Home from '@/pages/Home';
import Play from '@/pages/Play';
import { isXbox } from '@/settings/schema';
import { useSettings } from '@/stores/settingsStore';
import { useUi } from '@/stores/uiStore';

// Three.js et les écrans secondaires ne se chargent qu'au besoin.
const Game = lazy(() => import('@/pages/Game'));
const PAGES = {
  home: Home,
  play: Play,
  armory: lazy(() => import('@/pages/Armory')),
  stats: lazy(() => import('@/pages/Stats')),
  progress: lazy(() => import('@/pages/Progress')),
  settings: lazy(() => import('@/pages/SettingsPage')),
};

export default function App() {
  useNavigation();
  const page = useUi((s) => s.page);
  const game = useUi((s) => s.game);
  const ui = useSettings((s) => s.settings.ui);
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', ui.accent);
    if (isXbox()) document.documentElement.dataset.tv = '';
  }, [ui.accent]);

  if (game) return <Suspense fallback={null}><Game /></Suspense>;
  const Page = PAGES[page];
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion={ui.reducedMotion ? 'always' : 'user'}>
        <div className="flex h-full flex-col">
          {page !== 'home' && <TopBar />}
          <AnimatePresence mode="wait" initial={false}>
            <m.main key={page} className="min-h-0 flex-1" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.13 }}>
              <Suspense fallback={null}><Page /></Suspense>
            </m.main>
          </AnimatePresence>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
