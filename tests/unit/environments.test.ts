import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ENVIRONMENTS } from '@/environments/catalog';
import { EnvBuilder } from '@/environments/EnvBuilder';
import { MODES } from '@/game-modes';
import { BODY, DEFAULT_TUNING } from '@/movement/config';
import { MovementController } from '@/movement/MovementController';
import { resolveConfig } from '@/scenes/GameEngine';
import { TargetManager } from '@/targets/TargetManager';
import { mulberry32 } from '@/utils/math';

beforeAll(() => {
  // Les panneaux dessinent sur un canvas : un faux contexte suffit ici.
  const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ctx }) } });
});

const build = async (id: string) => {
  const mod = await ENVIRONMENTS.find((e) => e.id === id)!.load();
  const b = new EnvBuilder({ textureSize: 8, normals: false, aoRays: 0, cell: 5, anisotropy: 1 });
  mod.default(b);
  return b as unknown as { world: EnvBuilder['world']; zones: EnvBuilder['zones']; spawnPoint: { x: number; y: number; z: number; yaw: number } };
};

describe.each(ENVIRONMENTS.map((e) => e.id))('environnement %s', (id) => {
  it('retient un joueur qui court et saute partout pendant 5 minutes', async () => {
    const { world, spawnPoint: p } = await build(id);
    const rng = mulberry32(3);
    const m = new MovementController(world, { ...DEFAULT_TUNING });
    m.teleport(p.x, p.y, p.z);
    let yaw = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 300 * 60; i++) {
      if (i % 40 === 0) yaw += (rng() - 0.5) * 3;
      m.update(1 / 60, { x: 0, y: 1, yaw, sprint: true, tacSprint: false, walk: false, crouch: i % 900 > 800, crouchPressed: i % 500 === 0, jumpPressed: i % 90 === 0, ads: false, busy: false, mobility: 1 });
      seen.add(`${Math.round(m.x / 3)},${Math.round(m.z / 3)}`);
      expect(Math.abs(m.x) < 19 && m.z > -54 && m.z < 13 && m.y > -0.01 && m.y < 9, `sortie en ${m.x.toFixed(1)}, ${m.y.toFixed(1)}, ${m.z.toFixed(1)}`).toBe(true);
      if (i % 30 === 0) {
        world.near(m.x, m.z, 0.01, (b) => {
          const wx = m.x - b.cx;
          const wz = m.z - b.cz;
          const inside = b.solid && Math.abs(b.cos * wx - b.sin * wz) < b.hx - 0.02 && Math.abs(b.sin * wx + b.cos * wz) < b.hz - 0.02;
          expect(inside && b.cy + b.hy > m.y + BODY.stepHeight + 0.02 && b.cy - b.hy < m.y + 1, `dans un mur en ${m.x.toFixed(2)}, ${m.z.toFixed(2)}`).toBe(false);
        });
      }
    }
    expect(seen.size).toBeGreaterThan(20);
  });

  it.each(MODES.map((m) => m.id))('le mode %s y fait toujours apparaître des cibles visibles', async (mode) => {
    const { world, zones, spawnPoint: p } = await build(id);
    const c = resolveConfig({ mode, env: id, weapon: 'sp46', difficulty: 'regular' });
    const eye = new THREE.Vector3(p.x, 1.64, p.z);
    const look = new THREE.Vector3(0, 0, -1);
    const t = new TargetManager(world, zones, c, eye, () => look, mulberry32(9));
    let fails = 0;
    for (let i = 0; i < 60; i++) {
      for (let k = 0; k < c.count; k++) {
        const s = t.spawn();
        if (!s) {
          fails++;
          continue;
        }
        const a = s.aimPoint(new THREE.Vector3());
        const d = a.clone().sub(eye).normalize();
        expect(t.raycast(eye, d), 'une cible apparue doit être touchable').not.toBeNull();
        // Le joueur regarde la cible qu'il vient d'abattre.
        look.copy(d);
      }
      for (let f = 0; f < 30; f++) t.update(1 / 30);
      for (const s of t.active) expect(world.sphereBlocked(s.pos.x, s.pos.y + (s.shape === 'human' ? 1 : 0), s.pos.z, 0.05), 'cible dans un mur').toBe(false);
      t.clear();
      if (i % 5 === 0) look.set(0, 0, -1);
    }
    expect(fails / (60 * c.count)).toBeLessThan(0.03);
  });
});
