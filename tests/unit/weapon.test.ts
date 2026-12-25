import { describe, expect, it } from 'vitest';
import { WEAPONS } from '@/weapons/catalog';
import { WeaponController, type WeaponInput } from '@/weapons/WeaponController';

const idle: WeaponInput = { fire: false, firePressed: false, ads: false, reload: false, sprinting: false };
const burst = (fps: number, seconds: number, w = new WeaponController(WEAPONS[0], () => true)) => {
  let n = 0;
  for (let i = 0; i < Math.round(fps * seconds); i++) n += w.update(1 / fps, { ...idle, fire: true, firePressed: i === 0 });
  return n;
};

describe('arme', () => {
  it('tire une seule balle par clic, même à 10 images/s', () => {
    const w = new WeaponController(WEAPONS[0], () => true);
    expect(w.update(0.1, { ...idle, fire: true, firePressed: true })).toBe(1);
    expect(w.update(0.1, idle)).toBe(0);
  });
  it('garde la même cadence à toutes les fréquences d’images', () => {
    const want = (WEAPONS[0].rpm / 60) * 3;
    for (const fps of [20, 60, 144, 240]) expect(Math.abs(burst(fps, 3) - want)).toBeLessThan(2);
  });
  it('un pistolet semi-automatique exige un appui par tir', () => {
    expect(burst(60, 1, new WeaponController(WEAPONS.find((w) => !w.auto)!, () => true))).toBe(1);
  });
  it('attend la sortie de sprint sans perdre le clic', () => {
    const w = new WeaponController(WEAPONS[0], () => true);
    w.update(1 / 60, { ...idle, sprinting: true });
    let n = w.update(1 / 60, { ...idle, firePressed: true });
    expect(n).toBe(0);
    for (let i = 0; i < 12; i++) n += w.update(1 / 60, idle);
    expect(n).toBe(1);
  });
  it('recharge quand le chargeur est vide', () => {
    const w = new WeaponController(WEAPONS[0], () => false);
    expect(burst(60, 3.2, w)).toBe(WEAPONS[0].magazine);
    expect(w.reloading).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) w.update(1 / 60, idle);
    expect(w.ammo).toBe(WEAPONS[0].magazine);
  });
});
