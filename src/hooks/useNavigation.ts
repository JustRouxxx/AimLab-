import { useEffect } from 'react';
import { claimGamepad, readPad } from '@/controls/InputManager';
import { useHud } from '@/stores/hudStore';
import { TABS, useUi } from '@/stores/uiStore';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]';
type Dir = 'up' | 'down' | 'left' | 'right';

/** En jeu, la manette et le clavier appartiennent au moteur. */
const playing = () => {
  const { game, result } = useUi.getState();
  const s = useHud.getState().status;
  return !!game && !result && (s === 'running' || s === 'countdown' || s === 'loading');
};

/** Seule la fenêtre au premier plan reçoit le focus. */
const scope = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('[data-scope]')].pop() ?? document.body;

function moveFocus(dir: Dir) {
  const root = scope();
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent !== null && e.dataset.nonav === undefined);
  if (!items.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !root.contains(cur) || cur === document.body) {
    (items.find((e) => e.dataset.first !== undefined) ?? items[0]).focus();
    return;
  }
  const a = cur.getBoundingClientRect();
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const e of items) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect();
    const ahead = horizontal ? (sign > 0 ? b.left - a.right : a.left - b.right) : sign > 0 ? b.top - a.bottom : a.top - b.bottom;
    if (ahead < -4) continue;
    // Écart transversal : nul si les deux éléments se chevauchent sur l'autre axe.
    const off = horizontal ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
    const center = horizontal ? Math.abs((b.top + b.bottom - a.top - a.bottom) / 2) : Math.abs((b.left + b.right - a.left - a.right) / 2);
    const s = Math.max(0, ahead) + off * 4 + center * 0.15;
    if (s < score) {
      score = s;
      best = e;
    }
  }
  if (best) {
    best.focus({ preventScroll: true });
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

/** Ajuste un curseur et prévient React du changement. */
function nudge(el: HTMLInputElement, sign: number) {
  const step = Number(el.step) || 1;
  const span = Number(el.max) - Number(el.min);
  const by = Math.max(step, Math.round(span / 40 / step) * step);
  const v = Math.min(Number(el.max), Math.max(Number(el.min), Number(el.value) + sign * by));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(v));
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

function direction(dir: Dir) {
  const el = document.activeElement;
  if (el instanceof HTMLInputElement && el.type === 'range' && (dir === 'left' || dir === 'right')) nudge(el, dir === 'right' ? 1 : -1);
  else moveFocus(dir);
}

let lastBack = 0;
/** Retour d'un cran. Dédoublonné : Edge Xbox peut signaler B deux fois. */
function back() {
  const now = performance.now();
  if (now - lastBack < 350) return;
  lastBack = now;
  const own = scope().querySelector<HTMLElement>('[data-back]');
  if (own) return own.click();
  const ui = useUi.getState();
  if (ui.game) ui.quit();
  else if (ui.page !== 'home') ui.go('home');
}

function shiftTab(by: number) {
  const ui = useUi.getState();
  if (ui.game) return;
  const i = TABS.findIndex((t) => t.id === ui.page);
  ui.go(TABS[(i + by + TABS.length) % TABS.length].id);
}

/** Navigation à la manette, aux flèches et avec le bouton Retour. */
export function useNavigation() {
  useEffect(() => {
    claimGamepad();
    let raf = 0;
    let prev: boolean[] = [];
    let held: Dir | null = null;
    let repeat = 0;
    let pointer = -1e9;
    let wasPlaying = false;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const pad = readPad();
      if (!pad) return;
      const down = pad.buttons.map((b) => b.pressed);
      if (playing()) {
        prev = down;
        wasPlaying = true;
        return;
      }
      if (wasPlaying) {
        // Ignore les boutons encore enfoncés en sortant du jeu.
        prev = down;
        wasPlaying = false;
      }
      const hit = (i: number) => down[i] && !prev[i];
      const now = performance.now();
      const [x = 0, y = 0, , ry = 0] = pad.axes;
      // Si la console émule encore une souris, le stick gauche lui appartient.
      const emulated = now - pointer < 1200;
      const dir: Dir | null = down[12] ? 'up' : down[13] ? 'down' : down[14] ? 'left' : down[15] ? 'right'
        : emulated || Math.hypot(x, y) < 0.6 ? null
        : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
      if (dir !== held) {
        held = dir;
        repeat = now + 380;
        if (dir) direction(dir);
      } else if (dir && now > repeat) {
        repeat = now + 85;
        direction(dir);
      }
      if (dir || down.some(Boolean)) document.documentElement.dataset.pad = '';
      if (hit(0) && !emulated) {
        const el = document.activeElement as HTMLElement | null;
        if (el && scope().contains(el) && el !== document.body) el.click();
        else moveFocus('down');
      }
      if (hit(1)) back();
      if (hit(4)) shiftTab(-1);
      if (hit(5)) shiftTab(1);
      if (Math.abs(ry) > 0.25) (scope().querySelector('.scroll') ?? document.querySelector('.scroll'))?.scrollBy(0, ry * 16);
      prev = down;
    };
    raf = requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (playing()) return;
      const dirs: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement && el.type !== 'range';
      if (dirs[e.code] && !typing) {
        e.preventDefault();
        direction(dirs[e.code]);
      }
      if (e.code === 'Escape') back();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) {
        pointer = performance.now();
        delete document.documentElement.dataset.pad;
      }
    };

    // Une entrée d'historique « tampon » : le bouton Retour (B sur Xbox)
    // remonte dans l'application au lieu de quitter la page.
    const guard = () => history.state?.guard || history.pushState({ guard: true }, '');
    const onPop = () => {
      const ui = useUi.getState();
      if (!playing()) back();
      if (ui.game || ui.page !== 'home') guard();
    };
    const un = useUi.subscribe((s) => {
      if (s.game || s.page !== 'home') guard();
    });
    addEventListener('keydown', onKey);
    addEventListener('pointermove', onMove);
    addEventListener('popstate', onPop);
    addEventListener('gamepadconnected', claimGamepad);
    return () => {
      cancelAnimationFrame(raf);
      un();
      removeEventListener('keydown', onKey);
      removeEventListener('pointermove', onMove);
      removeEventListener('popstate', onPop);
      removeEventListener('gamepadconnected', claimGamepad);
    };
  }, []);
}
