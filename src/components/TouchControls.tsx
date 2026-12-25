import { ArrowUp, ChevronsDown, Crosshair, Pause, RotateCw, Target } from 'lucide-react';
import { useRef, useState, type PointerEvent as PE, type ReactNode } from 'react';
import type { InputManager } from '@/controls/InputManager';

/** Commandes tactiles : joystick flottant à gauche, visée à droite. */
export function TouchControls({ input, onPause }: { input: InputManager; onPause: () => void }) {
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const move = useRef<{ id: number; x: number; y: number } | null>(null);
  const look = useRef(new Map<number, { x: number; y: number }>());
  const t = input.touch;
  const R = 54;

  const moveStick = (e: PE) => {
    const m = move.current;
    if (!m || m.id !== e.pointerId) return;
    let dx = (e.clientX - m.x) / R;
    let dy = (e.clientY - m.y) / R;
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    t.x = dx;
    t.y = -dy;
    setStick({ x: m.x, y: m.y, dx: dx * R, dy: dy * R });
  };
  const endStick = (e: PE) => {
    if (move.current?.id !== e.pointerId) return;
    move.current = null;
    t.x = t.y = 0;
    setStick(null);
  };
  // Le doigt qui tire peut aussi viser : les deux gestes partagent ce suivi.
  const lookOn = (e: PE) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    look.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const lookMove = (e: PE) => {
    const p = look.current.get(e.pointerId);
    if (!p) return;
    t.dx += e.clientX - p.x;
    t.dy += e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
  };
  const lookOff = (e: PE) => look.current.delete(e.pointerId);

  const Btn = ({ label, on, off, className, children }: { label: string; on: () => void; off?: () => void; className: string; children: ReactNode }) => (
    <button
      type="button" aria-label={label} data-nonav
      className={`absolute grid place-items-center border border-white/35 bg-black/35 text-white active:bg-white/35 ${className}`}
      onPointerDown={(e) => { e.stopPropagation(); lookOn(e); on(); }}
      onPointerMove={lookMove}
      onPointerUp={(e) => { lookOff(e); off?.(); }}
      onPointerCancel={(e) => { lookOff(e); off?.(); }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
  return (
    <div className="absolute inset-0 touch-none select-none" style={{ padding: 'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' }}>
      <div
        className="absolute inset-y-0 left-0 w-[42%]" aria-label="Déplacement"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          setStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
        }}
        onPointerMove={moveStick} onPointerUp={endStick} onPointerCancel={endStick}
      />
      <div className="absolute inset-y-0 right-0 w-[58%]" aria-label="Visée" onPointerDown={lookOn} onPointerMove={lookMove} onPointerUp={lookOff} onPointerCancel={lookOff} />
      {stick ? (
        <div className="pointer-events-none fixed h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-black/20" style={{ left: stick.x, top: stick.y }}>
          <div className="absolute top-1/2 left-1/2 h-12 w-12 rounded-full bg-white/55" style={{ transform: `translate(calc(-50% + ${stick.dx}px), calc(-50% + ${stick.dy}px))` }} />
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-8 left-10 h-28 w-28 rounded-full border border-white/25" />
      )}
      <Btn label="Tirer" on={() => (t.fire = true)} off={() => (t.fire = false)} className="right-6 bottom-24 h-20 w-20 rounded-full"><Crosshair size={34} /></Btn>
      <Btn label="Viser" on={() => (t.ads = !t.ads)} className="right-30 bottom-32 h-14 w-14 rounded-full"><Target size={24} /></Btn>
      <Btn label="Sauter" on={() => (t.jump = true)} off={() => (t.jump = false)} className="right-8 bottom-5 h-14 w-14 rounded-full"><ArrowUp size={24} /></Btn>
      <Btn label="S’accroupir ou glisser" on={() => (t.crouch = !t.crouch)} className="right-28 bottom-12 h-14 w-14 rounded-full"><ChevronsDown size={24} /></Btn>
      <Btn label="Recharger" on={() => (t.reload = true)} off={() => (t.reload = false)} className="right-48 bottom-6 h-11 w-11 rounded-full"><RotateCw size={18} /></Btn>
      <Btn label="Pause" on={onPause} className="top-3 left-1/2 ml-16 h-11 w-11"><Pause size={18} /></Btn>
    </div>
  );
}
