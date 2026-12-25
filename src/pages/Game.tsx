import { RotateCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Hud, type HudHandle } from '@/components/Hud';
import { Results } from '@/components/Results';
import { SettingsPanel } from '@/components/SettingsPanel';
import { TouchControls } from '@/components/TouchControls';
import { Button, Meter } from '@/components/ui';
import { readPad } from '@/controls/InputManager';
import { getEnvironment } from '@/environments/catalog';
import { getMode } from '@/game-modes';
import { GameEngine } from '@/scenes/GameEngine';
import { isTouch, isXbox } from '@/settings/schema';
import { useHud } from '@/stores/hudStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useUi } from '@/stores/uiStore';

const HELP = {
  mouse: [['ZQSD / WASD', 'Se déplacer'], ['Maj', 'Sprinter (deux appuis : sprint tactique)'], ['C ou Ctrl', 'S’accroupir, glisser en sprint'], ['Espace', 'Sauter, annuler la glissade'], ['Clic gauche / droit', 'Tirer / Viser'], ['R', 'Recharger'], ['V', 'Marcher'], ['Échap', 'Pause']],
  gamepad: [['Sticks', 'Se déplacer / Viser'], ['L3', 'Sprinter (deux appuis : sprint tactique)'], ['B', 'S’accroupir, glisser en sprint'], ['A', 'Sauter, annuler la glissade'], ['RT / LT', 'Tirer / Viser'], ['X', 'Recharger'], ['Menu', 'Pause']],
  touch: [['Pouce gauche', 'Se déplacer (à fond : sprint)'], ['Pouce droit', 'Viser'], ['Boutons', 'Tirer, viser, sauter, glisser']],
};

export default function Game() {
  const { game, run, result, finish, quit } = useUi();
  const host = useRef<HTMLDivElement>(null);
  const hud = useRef<HudHandle>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const status = useHud((s) => s.status);
  const progress = useHud((s) => s.progress);
  const error = useHud((s) => s.error);
  const [tune, setTune] = useState(false);
  const [pad, setPad] = useState(() => isXbox() || !!readPad());
  const touch = isTouch();
  const spec = game!;

  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full';
    host.current!.append(canvas);
    const e = new GameEngine(canvas, spec, {
      settings: () => useSettings.getState().settings,
      onHit: (k) => hud.current?.hit(k),
      onAds: (v) => hud.current?.ads(v),
      onNotify: (t) => hud.current?.notify(t),
      onEnd: (r) => finish(r, useProfile.getState().addSession(r).completed),
    });
    setEngine(e);
    setTune(false);
    const un = useSettings.subscribe(() => e.applySettings());
    const onPad = () => setPad(true);
    addEventListener('gamepadconnected', onPad);
    // Accès aux mesures internes, uniquement avec ?debug (tests automatiques).
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __engine: e });
    void e.load();
    return () => {
      un();
      removeEventListener('gamepadconnected', onPad);
      e.dispose();
      canvas.remove();
    };
  }, [run]); // eslint-disable-line

  const start = (e: React.MouseEvent) => {
    // detail = 0 : validation à la manette ou au clavier, pas un vrai clic.
    const byPad = pad && (e.detail === 0 || isXbox());
    if (touch || isXbox()) void document.documentElement.requestFullscreen?.().catch(() => undefined);
    if (touch) void (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => undefined);
    engine?.begin(!touch && !byPad);
  };
  const title = spec.mode ? getMode(spec.mode).name : 'Exploration libre';
  const help = HELP[touch ? 'touch' : pad ? 'gamepad' : 'mouse'];

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      <div ref={host} className="absolute inset-0" />
      <Hud ref={hud} mode={spec.mode} />
      {touch && engine && (status === 'running' || status === 'countdown') && <TouchControls input={engine.input} onPause={() => engine.pause()} />}

      {status === 'loading' && (
        <div className="absolute inset-0 grid place-items-end bg-ink">
          <img src={`./previews/${spec.env}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          <div className="relative w-full px-[max(1.25rem,6vw)] pb-[9vh]">
            <p className="display text-6xl">{title}</p>
            <p className="mt-2 mb-5 text-lg text-dim">{getEnvironment(spec.env).name}</p>
            <Meter value={progress} max={1} label="Chargement" />
          </div>
        </div>
      )}

      {status === 'error' && (
        <div data-scope className="absolute inset-0 grid place-items-center bg-ink p-6">
          <div className="max-w-lg">
            <h1 className="display text-4xl">Affichage 3D interrompu</h1>
            <p className="mt-3 mb-6 text-dim">{error}</p>
            <Button data-back data-first onClick={quit}>Revenir au menu</Button>
          </div>
        </div>
      )}

      {(status === 'ready' || status === 'paused') && !result && (
        <div data-scope className={`absolute inset-0 z-10 flex flex-col ${tune ? 'bg-ink/82' : 'bg-ink/65'} px-[max(1.25rem,6vw)] py-[max(1.25rem,6vh)]`}>
          {tune ? (
            <>
              <div className="mb-5 flex items-center justify-between gap-4">
                <h1 className="display text-4xl">Réglages en direct</h1>
                <Button data-back onClick={() => setTune(false)}>Fermer</Button>
              </div>
              <SettingsPanel initial="camera" only={['camera', 'movement', 'look', 'gamepad', 'gameplay', 'graphics', 'audio']} />
            </>
          ) : (
            <div className="scroll flex min-h-0 flex-1 flex-col justify-center gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-col items-start gap-2">
                <p className="text-dim">{status === 'paused' ? 'En pause' : getEnvironment(spec.env).name}</p>
                <h1 className="display mb-2 text-6xl">{title}</h1>
                {spec.mode && status === 'ready' && <p className="mb-4 max-w-lg text-lg text-dim">{getMode(spec.mode).rules}</p>}
                <Button variant="primary" data-first autoFocus onClick={start}>{status === 'paused' ? 'Reprendre' : 'Commencer'}</Button>
                <Button onClick={() => setTune(true)}>Réglages en direct</Button>
                {status === 'paused' && spec.mode && <Button onClick={() => useUi.getState().launch(spec)}>Recommencer</Button>}
                <Button data-back variant="quiet" className="-ml-3" onClick={quit}>Quitter</Button>
              </div>
              <dl className="grid shrink-0 grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[0.95rem]">
                {help.map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold">{k}</dt><dd className="text-dim">{v}</dd></div>)}
              </dl>
            </div>
          )}
        </div>
      )}
      {result && <Results record={result.record} completed={result.completed} />}

      {touch && (
        <div className="absolute inset-0 z-30 hidden place-items-center bg-ink p-8 text-center portrait:grid">
          <div><RotateCw size={44} className="mx-auto mb-4" /><p className="display text-3xl">Tournez l’appareil</p><p className="mt-2 text-dim">L’entraînement se joue en mode paysage.</p></div>
        </div>
      )}
    </div>
  );
}
