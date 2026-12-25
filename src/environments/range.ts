import type { EnvBuilder } from './EnvBuilder';
import { barrel, barricade, berm, container, crate, jersey, pine, ridges, sandbags, tires } from './props';
import type { Lighting } from './types';
import { mulberry32, range as rnd } from '@/utils/math';

export const lighting: Lighting = {
  sunDir: [0.55, 0.62, 0.42], sunColor: '#ffe2b8', sun: 3.1, skyColor: '#a9bccb', groundColor: '#7d715c', hemi: 1.7,
  zenith: '#5d7a94', horizon: '#cfcfc6', glow: '#ffe9c4', clouds: 0.55, fog: ['#c3c5be', 55, 260], exposure: 1.22,
};

/** SHOOTING RANGE — stand militaire à ciel ouvert, cibles de 8 à 45 m. */
export default function build(b: EnvBuilder) {
  b.spawn(0, 1.27);
  b.box('dirt', 0, -0.2, -40, 220, 0.2, 220, { tint: '#d9cfb4', collide: false });
  // Dalle et pas de tir couverts
  b.box('concrete', 0, 0, 2.2, 26, 0.06, 7.4, { tint: '#d6d6d2', collide: false });
  b.box('paint', 0, 0.062, -1.2, 26, 0.004, 0.12, { tint: '#b3302b', collide: false });
  for (const x of [-12.6, -6.3, 6.3, 12.6]) {
    b.box('steel', x, 0, -1.1, 0.16, 3.1, 0.16, { tint: '#53585c' });
    b.box('steel', x, 0, 5.4, 0.16, 3.5, 0.16, { tint: '#53585c' });
    b.box('steel', x, 3.1, 2.1, 0.14, 0.18, 7, { tint: '#474c50', collide: false });
  }
  b.box('corrugated', 0, 3.28, 2.1, 27, 0.08, 7.6, { tint: '#8b9196' });
  b.box('corrugated', 0, 0, 5.9, 27, 3.4, 0.12, { tint: '#a8ada9' });
  for (const x of [-9.4, -3.8, 3.8, 9.4]) {
    // Tables de tir
    b.box('wood', x, 0.92, -0.7, 2, 0.07, 0.75, { tint: '#b59a70' });
    for (const l of [-0.85, 0.85]) b.box('steel', x + l, 0, -0.7, 0.07, 0.92, 0.6, { tint: '#3e4246' });
  }
  for (const [i, x] of [-9.4, -3.8, 3.8, 9.4].entries()) b.sign(`P${i + 1}`, x, 2.75, -1.2, 0.7, 0.4, Math.PI);
  crate(b, -11.2, 0, 4.4, 1);
  crate(b, -11.1, 1, 4.5, 0.7, 0.3);
  crate(b, -9.9, 0, 4.7, 0.8, 0.2);
  barrel(b, 11.4, 4.7);
  barrel(b, 10.7, 5, '#39434a');
  b.box('panel', 6.2, 0, 5, 2.4, 1.1, 0.7, { tint: '#59624f' });

  // Couloir de tir
  for (const [d, xs] of [[10, [-14, 14]], [20, [-14, 14]], [30, [-14, 14]], [45, [-14, 14]]] as [number, number[]][])
    for (const x of xs) {
      b.box('steel', x, 0, -d, 0.07, 1.6, 0.07, { tint: '#5a5f63' });
      b.sign(`${d} M`, x + (x < 0 ? 0.5 : -0.5), 1.45, -d + 0.05, 1.05, 0.5, 0, '#f2f3f4', d > 25 ? '#8f2320' : '#1c1f21');
    }
  berm(b, -19, -24, 62);
  berm(b, 19, -24, 62);
  berm(b, 0, -56, 46, Math.PI / 2, 5.2, 10);
  for (let i = 0; i < 9; i++) if (i % 3 !== 1) jersey(b, -10 + i * 2.6, -14, Math.PI / 2, 2.4);
  sandbags(b, -4.6, -8.5, 3.2, 4);
  sandbags(b, 6.4, -9.4, 3.2, 3, 0.12);
  barricade(b, -8.8, -11.6);
  barricade(b, 9.6, -17.5, -0.2);
  barricade(b, -2.4, -22);
  container(b, -10.6, 0, -27, 0.25, '#4f6257');
  container(b, 11, 0, -31, Math.PI / 2 - 0.12, '#8a3a2c');
  container(b, 11, 2.6, -31, Math.PI / 2 - 0.12, '#4a5a68');
  container(b, -3.4, 0, -40, Math.PI / 2, '#a08a55');
  tires(b, 4.4, -19.6, 4);
  tires(b, 5.2, -19.8, 3);
  tires(b, -6.8, -33.5, 5);
  crate(b, 3.2, 0, -28, 1.2, 0.3);
  crate(b, 3.3, 1.2, -28, 0.8, 0.7);
  crate(b, -13, 0, -18.4, 1.1, 0.15);
  barrel(b, 1.2, -34, '#7a2a22');
  barrel(b, 1.9, -34.3, '#39434a');
  barrel(b, -12.4, -20);
  // Mur de béton haut, avec fenêtres de tir
  b.wall('concrete', 'x', 1, 0, -36, 12, 3.2, 0.3, [{ a: 1.4, b: 3, lo: 1, hi: 2.2 }, { a: 5, b: 6.6, lo: 0, hi: 2.3 }, { a: 8.8, b: 10.4, lo: 1, hi: 2.2 }], '#c7c5bd');
  // Mirador
  for (const [x, z] of [[-15.6, -44], [-13.2, -44], [-15.6, -46.4], [-13.2, -46.4]]) b.box('wood', x, 0, z, 0.18, 6.2, 0.18, { tint: '#8d7450' });
  b.box('wood', -14.4, 3.4, -45.2, 3, 0.14, 3, { tint: '#a78a5e' });
  b.box('wood', -14.4, 3.54, -43.8, 3, 0.9, 0.08, { tint: '#a78a5e' });
  b.box('corrugated', -14.4, 6.1, -45.2, 3.6, 0.1, 3.6, { tint: '#6d7467' });

  // Clôture, forêt et reliefs
  const rng = mulberry32(12);
  for (let i = 0; i < 120; i++) {
    const a = rng() * Math.PI * 2;
    const r = rnd(rng, 46, 105);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 24;
    if (Math.abs(x) < 26 && z < 16) continue;
    pine(b, x, z, rnd(rng, 6, 12), rng() < 0.5 ? '#4b5a3f' : '#56654a');
  }
  ridges(b, 150, 34, '#7d8a86', 1.3);
  ridges(b, 118, 15, '#66705f', 4.1);

  b.barrier(0, 6.3, 60, 0.4);
  b.barrier(-13.6, 2, 0.4, 9);
  b.barrier(13.6, 2, 0.4, 9);
  b.barrier(-17, -26, 0.4, 62);
  b.barrier(17, -26, 0.4, 62);
  b.barrier(0, -52, 40, 0.4);
  b.zone(0, 0, -26, 28, 4.2, 40);
  b.zone(0, 0, -14, 26, 3.4, 16);
  b.zone(-14.4, 3.54, -45.2, 2.4, 2, 2);
}
