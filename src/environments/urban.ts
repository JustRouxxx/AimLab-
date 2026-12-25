import type { EnvBuilder, MaterialId } from './EnvBuilder';
import { barrel, car, crate, jersey, lamp, ridges, sandbags } from './props';
import type { Lighting } from './types';

export const lighting: Lighting = {
  sunDir: [-0.38, 0.72, 0.5], sunColor: '#ffe9d2', sun: 2.7, skyColor: '#a8b6c4', groundColor: '#6b6660', hemi: 2,
  zenith: '#6c8296', horizon: '#c6c9c8', glow: '#fff0dc', clouds: 0.8, fog: ['#bcc1c2', 40, 170], exposure: 1.2,
};

const FLOOR = 3.2;

/** Immeuble à façade ouverte : certaines fenêtres donnent sur une vraie pièce. */
function building(b: EnvBuilder, side: 1 | -1, x: number, z: number, len: number, floors: number, mat: MaterialId, tint: string, seed: number) {
  const face = x; // plan de la façade
  const depth = 9;
  const room = 2.4;
  const back = -side; // l'intérieur s'éloigne de la rue
  const h = floors * FLOOR;
  b.box('plaster', face + back * (room + (depth - room) / 2), 0, z, depth - room, h, len, { tint: '#8c8880' });
  for (const e of [-1, 1]) b.box(mat, face + back * (room / 2), 0, z + e * (len / 2 - 0.12), room, h, 0.24, { tint });
  const n = Math.floor(len / 2.9);
  const gap = len / n;
  for (let f = 0; f < floors; f++) {
    const y = f * FLOOR;
    const open: { a: number; b: number; lo: number; hi: number }[] = [];
    for (let i = 0; i < n; i++) {
      const c = gap * (i + 0.5);
      const k = (i * 7 + f * 5 + seed * 3) % 10;
      const wz = z - len / 2 + c;
      const door = f === 0 && k % 3 === 0;
      if (k < 6) {
        open.push({ a: c - (door ? 0.6 : 0.72), b: c + (door ? 0.6 : 0.72), lo: door ? 0 : 0.95, hi: door ? 2.3 : 2.45 });
        if (!door || k === 0) b.zone(face + back * 1.15, y, wz, 1, 2.6, 1);
      } else {
        // Fenêtre fermée : vitre en retrait et encadrement
        b.box('glass', face + side * 0.13, y + 0.95, wz, 0.04, 1.5, 1.4, { tint: '#2a333a', collide: false });
        b.box('paint', face + side * 0.15, y + 0.95, wz, 0.05, 1.5, 0.05, { tint: '#d6d6d2', collide: false });
        b.box('paint', face + side * 0.15, y + 1.7, wz, 0.05, 0.05, 1.4, { tint: '#d6d6d2', collide: false });
      }
      b.box('concrete', face + side * 0.17, y + (door ? 2.3 : 0.86), wz, 0.2, 0.1, 1.7, { tint: '#d8d5cc', collide: false });
      if (k === 8) b.box('panel', face + side * 0.36, y + 0.35, wz + 0.2, 0.42, 0.5, 0.75, { tint: '#d9dbd8', collide: false });
    }
    b.wall(mat, 'z', face, y, z, len, FLOOR, 0.24, open, tint);
    if (f > 0) b.box('concrete', face + back * (room / 2), y - 0.14, z, room, 0.14, len - 0.4, { tint: '#a5a29a' });
    b.box('concrete', face + side * 0.16, y + FLOOR - 0.16, z, 0.12, 0.16, len, { tint: '#c9c5ba', collide: false });
  }
  b.box('concrete', face + back * (depth / 2 - 0.1), h, z, depth + 0.4, 0.18, len + 0.2, { tint: '#a8a59d' });
  b.box(mat, face + side * 0.02, h + 0.18, z, 0.22, 0.7, len, { tint });
  b.box('panel', face + back * 5, h + 0.18, z + 1, 2, 1.3, 2.4, { tint: '#9ea3a4' });
}

/** URBAN TRAINING — rue barricadée, tireurs aux fenêtres, au sol et sur les toits. */
export default function build(b: EnvBuilder) {
  b.spawn(0, 4.37);
  b.box('asphalt', 0, -0.2, -26, 9.4, 0.2, 84, { tint: '#c9ccce', collide: false });
  b.box('dirt', 0, -0.42, -26, 200, 0.2, 200, { tint: '#8f8a7d', collide: false });
  for (const s of [-1, 1]) {
    b.box('concrete', s * 6.4, 0, -26, 3.4, 0.14, 84, { tint: '#c4c2bb' });
    b.box('concrete', s * 4.7, 0, -26, 0.18, 0.17, 84, { tint: '#dedbd2', collide: false });
    b.box('concrete', s * 9.3, -0.2, -26, 2.6, 0.2, 84, { tint: '#8f8d87', collide: false });
  }
  for (let z = 10; z > -62; z -= 4.6) b.box('paint', 0, 0, z, 0.14, 0.006, 2.2, { tint: '#cfcfca', collide: false });
  for (let i = 0; i < 7; i++) b.box('paint', -3.6 + i * 1.2, 0, -15.5, 0.6, 0.006, 3, { tint: '#d6d6d1', collide: false });

  building(b, 1, -8.1, 3.4, 14.6, 3, 'brick', '#e6ddd6', 1);
  building(b, 1, -8.1, -12.8, 16, 4, 'plaster', '#d8c7a6', 4);
  building(b, 1, -8.1, -31, 18, 3, 'plaster', '#b9b7ad', 2);
  building(b, -1, 8.1, 2, 17, 4, 'plaster', '#c4c9c6', 3);
  building(b, -1, 8.1, -15.4, 15.6, 3, 'brick', '#e0d6cf', 5);
  building(b, -1, 8.1, -32.6, 16.6, 4, 'plaster', '#cbb394', 7);

  // Fond de rue : passage couvert et passerelle
  b.wall('concrete', 'x', 0, 0, -45, 17, 7.4, 0.4, [{ a: 1.6, b: 3.2, lo: 4.2, hi: 5.8 }, { a: 5.4, b: 11.6, lo: 0, hi: 3 }, { a: 13.6, b: 15.2, lo: 4.2, hi: 5.8 }], '#b8b5ac');
  b.box('concrete', 0, 3.4, -46.8, 17, 0.24, 3.4, { tint: '#9d9b94' });
  b.box('plaster', 0, 0, -52, 17, 9, 6, { tint: '#8f8b82' });
  b.zone(-6.1, 3.64, -46.6, 1.2, 2.2, 1.2);
  b.zone(6.1, 3.64, -46.6, 1.2, 2.2, 1.2);
  b.box('concrete', 0, 3.7, -24, 16, 0.22, 2, { tint: '#a9a69e' });
  for (const z of [-23.05, -24.95]) b.box('steel', 0, 3.92, z, 16, 0.95, 0.05, { tint: '#4b5054', solid: true });
  b.zone(0, 3.92, -24, 13, 2.6, 0.8);
  b.box('concrete', 0, 0, 9.6, 17, 5, 0.6, { tint: '#aeaba2' });
  b.box('corrugated', 0, 0, 9.24, 5.4, 3.4, 0.1, { tint: '#5a6468' });

  car(b, -2.9, -8, Math.PI / 2 + 0.06, '#8c9296');
  car(b, 3.1, -19, Math.PI / 2 - 0.35, '#74322a');
  car(b, -2.4, -31, 0.5, '#2f3a42');
  car(b, 3.2, -38, Math.PI / 2, '#b9b4a6');
  jersey(b, 1.7, -4.4, Math.PI / 2 - 0.1);
  jersey(b, 4, -11.8, 0.4);
  jersey(b, -0.9, -14, Math.PI / 2);
  jersey(b, 1.7, -27.6, Math.PI / 2 + 0.2);
  jersey(b, -3.6, -21, Math.PI / 2);
  sandbags(b, -6, -3, 2.1, 4, Math.PI / 2 + 0.1);
  sandbags(b, 5.8, -26.6, 2.1, 4);
  crate(b, 6.4, 0.14, -7, 1.1, 0.2);
  crate(b, 6.5, 1.24, -7, 0.7, 0.5);
  crate(b, -6.6, 0.14, -19, 1, 0.1);
  barrel(b, 6.8, -2.6, '#39434a', 0.14);
  barrel(b, -6.9, -26.4, '#7a2a22', 0.14);
  b.box('panel', -6.6, 0.14, -9.6, 1.3, 1.3, 2, { tint: '#48604e' });
  lamp(b, -5.1, -5, 1, null);
  lamp(b, 5.1, -13, -1, null);
  lamp(b, -5.1, -25.5, 1, null);
  lamp(b, 5.1, -34, -1, null);
  // Auvents
  for (const [x, z, t] of [[-7.3, 0.5, '#8d2d28'], [7.3, -13, '#3f5a50'], [-7.3, -29, '#4c5a68']] as [number, number, string][]) b.box('fabric', x, 2.75, z, 1.5, 0.07, 3.4, { tint: t, collide: false });
  ridges(b, 120, 26, '#8b9499', 2.2);

  b.barrier(-8.3, -26, 0.2, 84);
  b.barrier(8.3, -26, 0.2, 84);
  b.barrier(0, -48.4, 20, 0.3);
  b.zone(0, 0, -20, 12, 3.2, 40);
  b.zone(0, 0, -8, 9, 2.8, 12);
}
