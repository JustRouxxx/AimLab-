import { describe, expect, it } from 'vitest';
import { CameraRig } from '@/camera/CameraRig';
import { BODY, DEFAULT_TUNING } from '@/movement/config';
import { CollisionWorld } from '@/movement/CollisionWorld';
import { MovementController, type MoveInput } from '@/movement/MovementController';
import { Spring } from '@/utils/math';

const input = (p: Partial<MoveInput> = {}): MoveInput => ({
  x: 0, y: 0, yaw: 0, sprint: false, tacSprint: false, walk: false, crouch: false,
  crouchPressed: false, jumpPressed: false, ads: false, busy: false, mobility: 1, ...p,
});
const setup = (build?: (w: CollisionWorld) => void) => {
  const w = new CollisionWorld();
  build?.(w);
  return new MovementController(w, { ...DEFAULT_TUNING });
};
const run = (m: MovementController, s: number, i: MoveInput, fps = 60) => {
  for (let k = 0; k < Math.round(s * fps); k++) {
    m.update(1 / fps, i);
    i.jumpPressed = i.crouchPressed = false;
  }
};

describe('déplacement', () => {
  it('atteint la vitesse de course en moins de 120 ms et s’arrête net', () => {
    const m = setup();
    run(m, 0.12, input({ y: 1 }));
    expect(m.speed).toBeCloseTo(DEFAULT_TUNING.runSpeed, 1);
    expect(m.z).toBeLessThan(0);
    run(m, 0.14, input());
    expect(m.speed).toBeLessThan(0.1);
  });

  it('respecte la hiérarchie marche < course < sprint < sprint tactique', () => {
    const v = (p: Partial<MoveInput>) => {
      const m = setup();
      run(m, 1, input({ y: 1, ...p }));
      return m.speed;
    };
    const s = [v({ crouch: true }), v({}), v({ sprint: true }), v({ sprint: true, tacSprint: true })];
    expect([...s].sort((a, b) => a - b)).toEqual(s);
    expect(v({ walk: true })).toBeLessThan(v({}));
    expect(v({ sprint: true, ads: true })).toBeLessThan(v({}));
  });

  it('donne la même trajectoire à 30, 60, 144 et 240 images/s', () => {
    const ends = [30, 60, 144, 240].map((fps) => {
      const m = setup();
      run(m, 1, input({ y: 1, x: 0.4, sprint: true }), fps);
      return Math.hypot(m.x, m.z);
    });
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThan(0.08);
  });

  it('saute à la hauteur réglée puis retombe au sol', () => {
    const m = setup();
    let top = 0;
    const i = input({ jumpPressed: true });
    for (let k = 0; k < 120; k++) {
      m.update(1 / 120, i);
      i.jumpPressed = false;
      top = Math.max(top, m.y);
    }
    expect(top).toBeCloseTo(DEFAULT_TUNING.jumpHeight, 1);
    expect(m.grounded).toBe(true);
    expect(m.y).toBe(0);
  });

  it('glisse depuis un sprint, et le saut annule la glissade sans décoller', () => {
    const m = setup();
    run(m, 0.5, input({ y: 1, sprint: true }));
    run(m, 0.2, input({ y: 1, sprint: true, crouchPressed: true }));
    expect(m.state).toBe('slide');
    expect(m.speed).toBeGreaterThan(DEFAULT_TUNING.sprintSpeed);
    run(m, 0.1, input({ y: 1, sprint: true, jumpPressed: true }));
    expect(m.state).toBe('sprint');
    expect(m.y).toBe(0);
  });
});

describe('collisions', () => {
  it('ne traverse pas un mur, même fin et même en sprint', () => {
    const m = setup((w) => w.add(0, 1.5, -5, 20, 3, 0.1));
    run(m, 3, input({ y: 1, sprint: true, tacSprint: true }));
    expect(m.z).toBeCloseTo(-5 + 0.05 + BODY.radius, 2);
  });

  it('glisse le long d’un mur oblique', () => {
    const m = setup((w) => w.add(0, 1.5, -4, 20, 3, 0.4, Math.PI / 5));
    run(m, 2, input({ y: 1 }));
    expect(Math.abs(m.x)).toBeGreaterThan(1);
  });

  it('monte et descend un escalier sans décoller', () => {
    const m = setup((w) => {
      for (let i = 0; i < 6; i++) w.add(0, (i + 1) * 0.1, -2 - i * 0.4, 3, (i + 1) * 0.2, 0.4);
      w.add(0, 0.6, -6, 3, 1.2, 4.4);
    });
    const i = input({ y: 1 });
    let top = 0;
    for (let k = 0; k < 240; k++) {
      m.update(1 / 60, i);
      top = Math.max(top, m.y);
      expect(m.state === 'air' && m.vy > 0).toBe(false);
    }
    expect(top).toBeCloseTo(1.2, 5);
    expect(m.y).toBe(0);
  });

  it('reste accroupi sous un plafond bas', () => {
    const m = setup((w) => w.add(0, 1.9, -3, 4, 1, 3));
    run(m, 0.95, input({ y: 1, crouch: true }));
    expect(m.z).toBeLessThan(-1.7);
    run(m, 0.3, input());
    expect(m.height).toBeCloseTo(BODY.crouchHeight, 2);
  });

  it('calcule les impacts et la ligne de vue', () => {
    const w = new CollisionWorld();
    w.add(0, 1, -10, 2, 2, 2);
    expect(w.raycast(0, 1, 0, 0, 0, -1, 100)?.t).toBeCloseTo(9);
    expect(w.raycast(0, 1, 0, 0, 0, -1, 100)?.nz).toBe(1);
    expect(w.visible(0, 1, 0, 0, 1, -20)).toBe(false);
    expect(w.visible(0, 3, 0, 0, 3, -20)).toBe(true);
  });
});

describe('caméra', () => {
  const settings = { fov: 105, sprintFov: 8, cameraBob: 1, headBob: 1, tilt: 1, landing: 1 };

  it('ne dévie jamais la visée, tous effets au maximum', () => {
    const m = setup();
    const cam = new CameraRig(settings);
    cam.setLook(0.4, 0.1);
    const d = { x: 0, y: 0, z: 0 };
    const ref = { ...cam.direction(d) };
    const i = input({ y: 1, x: 0.5, sprint: true, yaw: 0.4 });
    let moved = 0;
    for (let k = 0; k < 300; k++) {
      i.jumpPressed = k % 70 === 0;
      m.update(1 / 60, i);
      cam.update(1 / 60, m, 0, 1);
      moved = Math.max(moved, Math.abs(cam.roll));
      expect(cam.direction(d)).toEqual(ref);
    }
    expect(moved).toBeGreaterThan(0.003);
  });

  it('coupe chaque effet individuellement', () => {
    const m = setup();
    const cam = new CameraRig({ ...settings, cameraBob: 0, headBob: 0, tilt: 0, landing: 0, sprintFov: 0 });
    const i = input({ y: 1, x: 1, sprint: true });
    cam.update(1 / 60, m, 0, 1);
    const fov = cam.fov;
    for (let k = 0; k < 120; k++) {
      m.update(1 / 60, i);
      cam.update(1 / 60, m, 0, 1);
      expect(Math.abs(cam.roll)).toBe(0);
      expect(cam.y).toBeCloseTo(BODY.standHeight - BODY.eyeFromTop, 5);
      expect(cam.fov).toBeCloseTo(fov, 5);
    }
  });

  it('amortit pareil quelle que soit la fréquence d’images', () => {
    const at = (fps: number) => {
      const s = new Spring(14);
      s.kick(10);
      for (let i = 0; i < fps / 5; i++) s.update(0, 1 / fps);
      return s.x;
    };
    expect(at(30)).toBeCloseTo(at(240), 6);
  });
});
