import type { EnvBuilder } from './EnvBuilder';
import { barrel, crate, tires } from './props';
import type { Lighting } from './types';

export const lighting: Lighting = {
  sunDir: [0, 1, 0], sunColor: '#ffffff', sun: 0, skyColor: '#aebccb', groundColor: '#57544f', hemi: 1.15,
  zenith: '#20262b', horizon: '#39434b', glow: '#ffffff', clouds: 0, fog: ['#15181a', 24, 60], exposure: 1.3, indoor: true,
};

/** CLOSE QUARTERS — maison de tir intérieure, cibles de 3 à 12 m. */
export default function build(b: EnvBuilder) {
  b.spawn(0, 6.47);
  const W = 17;
  const L = 27;
  const cz = -4.5;
  const H = 5;
  b.box('concrete', 0, -0.2, cz, W, 0.2, L, { tint: '#b9bbbb', collide: false });
  for (const s of [-1, 1]) {
    b.box('panel', s * (W / 2 + 0.1), 0, cz, 0.2, H, L, { tint: '#8d959b' });
    b.box('panel', 0, 0, cz + s * (L / 2 + 0.1), W, H, 0.2, { tint: '#8d959b' });
    b.box('paint', s * (W / 2 - 0.02), 0, cz, 0.04, 1.05, L, { tint: '#3a4147', collide: false });
    b.box('paint', s * (W / 2 - 0.03), 1.05, cz, 0.04, 0.06, L, { tint: '#a72d29', collide: false });
  }
  b.box('corrugated', 0, H, cz, W + 0.4, 0.15, L + 0.4, { tint: '#6b7378' });
  for (let z = 7; z > -17; z -= 4) b.box('steel', 0, H - 0.35, z, W, 0.3, 0.16, { tint: '#3d4246', collide: false });
  for (let z = 5; z > -17; z -= 4)
    for (const x of [-4.6, 4.6]) {
      b.box('steel', x, H - 0.42, z, 0.34, 0.08, 2.3, { tint: '#2f3336', collide: false });
      b.box('glow', x, H - 0.45, z, 0.2, 0.03, 2.1, { tint: '#eaf3ff', collide: false });
      b.light(x, H - 0.6, z, '#dfeaff', 3.2, 10);
    }
  // Éclairage d'ambiance rouge dans les angles du fond
  b.box('glow', -8.3, 2.7, -15, 0.05, 0.08, 3, { tint: '#ff3a30', collide: false });
  b.light(-7.8, 2.6, -15, '#ff3a30', 5, 7);
  b.box('glow', 8.3, 2.7, -15, 0.05, 0.08, 3, { tint: '#ff3a30', collide: false });
  b.light(7.8, 2.6, -15, '#ff3a30', 5, 7);

  const wood = '#d3b88c';
  const h = 2.6;
  // Cloisons modulaires en contreplaqué, avec portes et fenêtres
  b.wall('wood', 'x', -5.6, 0, 1.6, 5.8, h, 0.14, [{ a: 3.6, b: 4.7, lo: 0, hi: 2.15 }], wood);
  b.wall('wood', 'x', 5.6, 0, 1.6, 5.8, h, 0.14, [{ a: 1.1, b: 2.2, lo: 0, hi: 2.15 }], wood);
  b.wall('wood', 'z', -2.75, 0, -2.4, 8, h, 0.14, [{ a: 1, b: 2.2, lo: 1, hi: 2 }, { a: 4.6, b: 5.8, lo: 0, hi: 2.15 }], wood);
  b.wall('wood', 'z', 2.75, 0, -2.4, 8, h, 0.14, [{ a: 1.6, b: 2.8, lo: 0, hi: 2.15 }, { a: 5, b: 6.4, lo: 1, hi: 2 }], wood);
  b.wall('wood', 'x', -5.6, 0, -6.4, 5.8, h, 0.14, [{ a: 1.2, b: 2.4, lo: 0, hi: 2.15 }, { a: 4, b: 5.2, lo: 1, hi: 2 }], wood);
  b.wall('wood', 'x', 5.6, 0, -6.4, 5.8, h, 0.14, [{ a: 0.8, b: 2, lo: 1, hi: 2 }, { a: 3.6, b: 4.8, lo: 0, hi: 2.15 }], wood);
  b.wall('wood', 'x', 0, 0, -11.6, 7, h, 0.14, [{ a: 0.8, b: 2, lo: 1, hi: 2 }, { a: 2.9, b: 4.1, lo: 0, hi: 2.15 }, { a: 5, b: 6.2, lo: 1, hi: 2 }], wood);
  for (const x of [-2.75, 2.75]) for (const z of [1.6, -6.4]) b.box('steel', x, 0, z, 0.2, h + 0.06, 0.2, { tint: '#3f4448' });

  crate(b, -1.3, 0, -1.4, 0.95, 0.2);
  crate(b, 1.5, 0, -4.6, 1, 0.1);
  crate(b, 1.45, 1, -4.6, 0.6, 0.5);
  crate(b, -7, 0, -9.4, 1.1, 0.1);
  crate(b, 6.8, 0, -13.6, 1.1, 0.35);
  crate(b, -6.8, 0, 0.2, 0.9, 0.2);
  barrel(b, 7.6, -0.4);
  barrel(b, 7, -0.9, '#39434a');
  barrel(b, -3.8, -14.6, '#7a2a22');
  tires(b, 3.6, -9, 4);
  tires(b, -7.4, -14.8, 5);
  b.box('panel', 0, 0, -8.8, 2.2, 1, 0.5, { tint: '#4d5a52' });
  b.box('panel', -5.4, 0, -3, 1.6, 0.8, 0.8, { tint: '#4b5358' });
  b.box('fabric', 5.8, 0, -4.7, 2, 0.45, 0.9, { tint: '#55604f' });

  for (let i = 0; i < 6; i++) b.box('paint', -2.5 + i, 0, 4.4, 0.55, 0.005, 0.16, { tint: '#d0a52e', collide: false });
  b.sign('A', -5.6, 3.6, 8.88, 1.2, 1.2, Math.PI, '#f2f3f4', '#a72d29');
  b.sign('ZONE DE TIR', 0, 3.1, -17.88, 4.4, 0.7, 0, '#f2f3f4', '#a72d29');

  b.zone(0, 0.4, -5, 5, 2, 12);
  b.zone(0, 0, -5, 5, 2.4, 12);
  b.zone(-5.6, 0, -2.4, 5, 2.4, 7);
  b.zone(5.6, 0, -2.4, 5, 2.4, 7);
  b.zone(0, 0, -14.6, 14, 2.6, 5);
  b.zone(-5.6, 0, 4.6, 4.6, 2.6, 5);
  b.zone(5.6, 0, 4.6, 4.6, 2.6, 5);
}
