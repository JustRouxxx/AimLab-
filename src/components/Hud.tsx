import { forwardRef, useImperativeHandle, useRef } from 'react';
import { getMode, type ModeId } from '@/game-modes';
import { useHud } from '@/stores/hudStore';
import { useSettings } from '@/stores/settingsStore';
import { clock, fmt, pct } from '@/utils/format';

export interface HudHandle {
  hit: (kind: 'hit' | 'head' | 'kill') => void;
  notify: (text: string) => void;
  /** Efface le viseur à mesure que l'optique prend le relais. */
  ads: (v: number) => void;
}

const replay = (el: HTMLElement) => {
  delete el.dataset.on;
  void el.offsetWidth;
  el.dataset.on = '';
};

const MOVE = { idle: 'Immobile', walk: 'Marche', run: 'Course', sprint: 'Sprint', tacsprint: 'Sprint tactique', crouch: 'Accroupi', slide: 'Glissade', air: 'En l’air' };

export const Hud = forwardRef<HudHandle, { mode: ModeId | null }>(function Hud({ mode }, ref) {
  const h = useHud();
  const s = useSettings((x) => x.settings);
  const marker = useRef<HTMLDivElement>(null);
  const note = useRef<HTMLDivElement>(null);
  const cross = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    hit: (kind) => {
      const el = marker.current!;
      el.style.color = kind === 'hit' ? '#fff' : 'var(--accent)';
      replay(el);
    },
    ads: (v) => {
      const o = v > 0.6 ? '0' : '1';
      if (cross.current && cross.current.style.opacity !== o) cross.current.style.opacity = o;
    },
    notify: (text) => {
      note.current!.textContent = text;
      replay(note.current!);
    },
  }), []);

  const g = s.gameplay;
  const info = mode ? getMode(mode) : null;
  const shown = h.status === 'running' || h.status === 'countdown';
  const track = h.tracking !== null;
  return (
    <div className={`pointer-events-none absolute inset-0 select-none ${shown ? '' : 'invisible'}`} style={{ textShadow: '0 1px 3px rgb(0 0 0 / .65)' }}>
      {/* Viseur */}
      <div ref={cross} className="absolute top-1/2 left-1/2 transition-opacity duration-75">
        {[0, 90, 180, 270].map((a) => (
          <span key={a} className="absolute" style={{ width: g.crosshairSize, height: 2, top: -1, left: 0, background: g.crosshairColor, boxShadow: '0 0 0 1px rgb(0 0 0 / .4)', transformOrigin: '0 50%', transform: `rotate(${a}deg) translateX(${g.crosshairGap}px)` }} />
        ))}
        {g.crosshairDot && <span className="absolute h-0.5 w-0.5 -translate-x-1/2 -translate-y-1/2" style={{ background: g.crosshairColor, boxShadow: '0 0 0 1px rgb(0 0 0 / .4)' }} />}
      </div>
      <div className="absolute top-1/2 left-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2">
        <div ref={marker} className="hitmarker h-full w-full">
          <svg viewBox="0 0 36 36" stroke="currentColor" strokeWidth="2.6"><path d="M4 4l9 9M32 4l-9 9M4 32l9-9M32 32l-9-9" /></svg>
        </div>
      </div>
      <div ref={note} className="notify display absolute inset-x-0 top-[36%] text-center text-3xl" />

      {h.status === 'countdown' && <div className="display num absolute inset-x-0 top-[22%] text-center text-8xl">{h.countdown}</div>}

      {/* Bandeau supérieur */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-[max(1.1rem,2.6vh)] px-[max(1.1rem,2.6vw)]">
        <div>
          <div className="display text-xl">{info?.name ?? 'Exploration libre'}</div>
          {info && <div className="num text-4xl leading-none">{fmt(h.score)}</div>}
        </div>
        <div className={`display num text-center text-5xl leading-none ${info && h.time <= 5 ? 'text-accent' : ''}`}>{clock(info ? Math.ceil(h.time) : h.time)}</div>
        <div className="min-w-24 text-right">
          {info && (
            <>
              <div className="text-[0.85rem]">{track ? 'Sur la cible' : 'Précision'}</div>
              <div className="num text-3xl leading-none">{pct(track ? h.tracking : h.accuracy)}</div>
              {!track && h.combo >= 5 && <div className="mt-1 text-[0.9rem]">Série de {h.combo}</div>}
            </>
          )}
          {s.graphics.showFps && <div className="num mt-1 text-[0.95rem]">{h.fps} i/s</div>}
        </div>
      </div>

      {/* Bas d'écran */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-[max(1.1rem,2.6vh)] px-[max(1.1rem,2.6vw)] pointer-coarse:hidden">
        <div className="w-44">
          <div className="text-[0.9rem]">{MOVE[h.move]}{!info && <span className="num ml-2">{h.speed.toFixed(1).replace('.', ',')} m/s</span>}</div>
          <div className="mt-1 h-[3px] bg-white/25"><div className="h-full bg-white" style={{ width: `${h.tac * 100}%` }} /></div>
        </div>
        <div className="text-right">
          <div className="num text-4xl leading-none">
            {h.reloading ? <span className="display text-2xl">Rechargement</span> : g.infiniteAmmo ? '∞' : <>{h.ammo}<span className="ml-1.5 text-xl opacity-70">{h.magazine}</span></>}
          </div>
        </div>
      </div>
    </div>
  );
});
