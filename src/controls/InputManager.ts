import type { GamepadSettings, Settings } from '@/settings/schema';
import { adsFactor, deadzone, mouseToLook, stickCurve, stickSpeed } from './sensitivity';
import { DEG } from '@/utils/math';

export type InputKind = 'mouse' | 'gamepad' | 'touch';

/** Intentions du joueur, tous périphériques confondus, lues une fois par image. */
export interface Frame {
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  sprint: boolean;
  tacSprint: boolean;
  walk: boolean;
  crouch: boolean;
  crouchPressed: boolean;
  jumpPressed: boolean;
  fire: boolean;
  firePressed: boolean;
  ads: boolean;
  reloadPressed: boolean;
  pausePressed: boolean;
}

/** Positions physiques : ZQSD (AZERTY) et WASD (QWERTY) sont les mêmes touches. */
const KEYS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['ControlLeft', 'KeyC'],
  jump: ['Space'],
  walk: ['AltLeft', 'KeyV'],
  reload: ['KeyR'],
};
const USED = new Set(Object.values(KEYS).flat());

/** Boutons d'une manette Xbox (disposition « standard »). */
const PAD = { A: 0, B: 1, X: 2, LT: 6, RT: 7, MENU: 9, L3: 10, UP: 12 };

export class InputManager {
  kind: InputKind = 'mouse';
  /** Écrit par les commandes tactiles. */
  readonly touch = { x: 0, y: 0, dx: 0, dy: 0, fire: false, ads: false, crouch: false, jump: false, reload: false };

  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mdx = 0;
  private mdy = 0;
  private lmb = false;
  private lmbPressed = false;
  private rmb = false;
  private adsLatch = false;
  private crouchLatch = false;
  private padSprint = false;
  private padTac = false;
  private lastSprintTap = -1;
  private tac = false;
  private prevPad: boolean[] = [];
  private prevTouch = { fire: false, jump: false, reload: false, crouch: false };
  private stick = { x: 0, y: 0 };
  private readonly off: (() => void)[] = [];
  private enabled = false;
  private freshLock = false;

  constructor(
    private el: HTMLElement,
    private getSettings: () => Settings,
  ) {
    const on = <K extends keyof DocumentEventMap>(t: Document | Window | HTMLElement, k: K | string, f: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.off.push(() => t.removeEventListener(k, f as EventListener, o));
    };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (!this.enabled) return;
      if (USED.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.kind = 'mouse';
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (KEYS.sprint.includes(e.code)) {
        this.tac = e.timeStamp - this.lastSprintTap < 320;
        this.lastSprintTap = e.timeStamp;
      }
    });
    on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    on(window, 'blur', () => this.clear());
    on(document, 'pointerlockchange', () => {
      this.freshLock = document.pointerLockElement === this.el;
    });
    on(document, 'mousemove', (e: MouseEvent) => {
      if (!this.enabled || document.pointerLockElement !== this.el) return;
      // Un saut parasite peut suivre la capture du pointeur : seul ce premier
      // événement est filtré. Ensuite tout compte, même un flick très rapide.
      if (this.freshLock) {
        this.freshLock = false;
        if (Math.hypot(e.movementX, e.movementY) > 200) return;
      }
      this.kind = 'mouse';
      this.mdx += e.movementX;
      this.mdy += e.movementY;
    });
    on(document, 'mousedown', (e: MouseEvent) => {
      if (!this.enabled || document.pointerLockElement !== this.el) return;
      this.kind = 'mouse';
      if (e.button === 0) this.lmb = this.lmbPressed = true;
      if (e.button === 2) {
        this.rmb = true;
        this.adsLatch = !this.adsLatch;
      }
    });
    on(document, 'mouseup', (e: MouseEvent) => {
      if (e.button === 0) this.lmb = false;
      if (e.button === 2) this.rmb = false;
    });
    on(el, 'contextmenu', (e: Event) => e.preventDefault());
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    this.clear();
    // Les boutons déjà enfoncés (celui qui vient de valider un menu) sont ignorés.
    const pad = readPad();
    this.prevPad = pad ? pad.buttons.map(isDown) : [];
  }

  clear() {
    this.keys.clear();
    this.pressed.clear();
    this.mdx = this.mdy = 0;
    this.lmb = this.lmbPressed = this.rmb = this.adsLatch = this.crouchLatch = false;
    this.padSprint = this.padTac = this.tac = false;
    Object.assign(this.touch, { x: 0, y: 0, dx: 0, dy: 0, fire: false, ads: false, crouch: false, jump: false, reload: false });
  }

  /** Un saut, un sprint ou une glissade annulée remet le joueur debout. */
  standUp() {
    this.crouchLatch = false;
    this.touch.crouch = false;
  }

  dispose() {
    for (const f of this.off) f();
  }

  poll(dt: number, ads: number, zoom: number, slow: number): Frame {
    const s = this.getSettings();
    const held = (k: string[]) => k.some((c) => this.keys.has(c));
    const hit = (k: string[]) => k.some((c) => this.pressed.has(c));
    const look = mouseToLook(this.mdx, this.mdy, s.look, ads, zoom);

    const f: Frame = {
      x: +held(KEYS.right) - +held(KEYS.left),
      y: +held(KEYS.forward) - +held(KEYS.back),
      yaw: look.yaw,
      pitch: look.pitch,
      sprint: held(KEYS.sprint) || s.movement.autoSprint,
      tacSprint: held(KEYS.sprint) && this.tac,
      walk: held(KEYS.walk),
      crouch: false,
      crouchPressed: hit(KEYS.crouch),
      jumpPressed: hit(KEYS.jump),
      fire: this.lmb,
      firePressed: this.lmbPressed,
      ads: s.gameplay.adsToggle ? this.adsLatch : this.rmb,
      reloadPressed: hit(KEYS.reload),
      pausePressed: false,
    };
    if (f.crouchPressed && s.movement.crouchToggle) this.crouchLatch = !this.crouchLatch;
    f.crouch = s.movement.crouchToggle ? this.crouchLatch : held(KEYS.crouch) || this.crouchLatch;

    if (this.enabled) this.pollPad(f, dt, s.gamepad, ads, zoom, slow, s.look.adsRelative);
    this.pollTouch(f, s, ads, zoom);

    if (f.jumpPressed || (f.sprint && f.y > 0.6 && !f.crouchPressed)) this.standUp();
    this.pressed.clear();
    this.mdx = this.mdy = 0;
    this.lmbPressed = false;
    return f;
  }

  private pollPad(f: Frame, dt: number, g: GamepadSettings, ads: number, zoom: number, slow: number, relative: boolean) {
    const pad = readPad();
    if (!pad) return;
    const down = pad.buttons.map(isDown);
    const edge = (i: number) => !!down[i] && !this.prevPad[i];
    const l = deadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, g.deadzone);
    const r = deadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, g.deadzone);
    if (l.m || r.m || down.some(Boolean)) this.kind = 'gamepad';
    if (this.kind !== 'gamepad') {
      this.prevPad = down;
      return;
    }
    if (l.m) {
      f.x = l.x * l.m;
      f.y = -l.y * l.m;
    }
    // L3 : sprint tenu jusqu'au relâchement du stick. Un second appui : sprint tactique.
    if (edge(PAD.L3)) {
      if (this.padSprint) this.padTac = true;
      this.padSprint = true;
      this.crouchLatch = false;
    }
    if (f.y < 0.5) this.padSprint = this.padTac = false;
    f.sprint ||= this.padSprint;
    f.tacSprint ||= this.padTac;

    const c = stickCurve(r.m, g.curve);
    // Léger lissage exact (≈ 12 ms) pour gommer les paliers du stick sans retard sensible.
    const k = 1 - Math.exp(-85 * dt);
    this.stick.x += (r.x * c - this.stick.x) * k;
    this.stick.y += (r.y * c - this.stick.y) * k;
    if (!r.m && Math.hypot(this.stick.x, this.stick.y) < 0.002) this.stick.x = this.stick.y = 0;
    const m = adsFactor({ adsSens: g.stickAds, adsRelative: relative }, ads, zoom) * DEG * dt * slow;
    f.yaw -= this.stick.x * stickSpeed(g.stickX) * m;
    f.pitch -= this.stick.y * stickSpeed(g.stickY) * 0.75 * m * (g.invertY ? -1 : 1);

    f.jumpPressed ||= edge(PAD.A);
    if (edge(PAD.B)) {
      f.crouchPressed = true;
      this.crouchLatch = !this.crouchLatch;
    }
    f.crouch ||= this.crouchLatch;
    f.reloadPressed ||= edge(PAD.X);
    f.ads ||= !!down[PAD.LT];
    f.fire ||= !!down[PAD.RT];
    f.firePressed ||= edge(PAD.RT);
    f.pausePressed ||= edge(PAD.MENU);
    this.prevPad = down;
  }

  private pollTouch(f: Frame, s: Settings, ads: number, zoom: number) {
    const t = this.touch;
    const p = this.prevTouch;
    if (t.x || t.y || t.dx || t.dy || t.fire) this.kind = 'touch';
    if (this.kind === 'touch') {
      f.x += t.x;
      f.y += t.y;
      // Pousser le joystick à fond vers l'avant déclenche le sprint.
      f.sprint ||= t.y > 0.92;
      const look = mouseToLook(t.dx * 4, t.dy * 4, s.look, ads, zoom);
      f.yaw += look.yaw;
      f.pitch += look.pitch;
      f.fire ||= t.fire;
      f.firePressed ||= t.fire && !p.fire;
      f.ads ||= t.ads;
      f.crouch ||= t.crouch;
      f.crouchPressed ||= t.crouch && !p.crouch;
      f.jumpPressed ||= t.jump && !p.jump;
      f.reloadPressed ||= t.reload && !p.reload;
    }
    t.dx = t.dy = 0;
    p.fire = t.fire;
    p.jump = t.jump;
    p.reload = t.reload;
    p.crouch = t.crouch;
  }

  rumble(strength: number, ms: number) {
    if (this.kind !== 'gamepad' || !this.getSettings().gamepad.vibration) return;
    const pad = readPad();
    void pad?.vibrationActuator
      ?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.7 })
      .catch(() => undefined);
  }
}

const isDown = (b: GamepadButton) => b.pressed || b.value > 0.35;

export function readPad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  for (const p of navigator.getGamepads()) if (p?.connected && p.buttons.length >= 10) return p;
  return null;
}

/**
 * Sur Xbox, Edge transforme la manette en souris. Cette propriété, propre à
 * Microsoft, désactive ce mode et donne accès aux vraies commandes.
 */
export function claimGamepad() {
  const nav = navigator as Navigator & { gamepadInputEmulation?: 'mouse' | 'keyboard' | 'gamepad' };
  if ('gamepadInputEmulation' in nav) {
    try {
      nav.gamepadInputEmulation = 'gamepad';
    } catch {
      // Navigateur qui refuse l'écriture : la navigation au curseur reste possible.
    }
  }
}
