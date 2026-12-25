import type { EnvBuilder } from './EnvBuilder';
import { barrel, container, crate, jersey, tires } from './props';
import type { Lighting } from './types';

export const lighting: Lighting = {
  sunDir: [-0.5, 0.5, -0.55], sunColor: '#8fb0dc', sun: 0.75, skyColor: '#6d86a8', groundColor: '#38414c', hemi: 1,
  zenith: '#0d1622', horizon: '#33465c', glow: '#8fa9c9', clouds: 0.7, fog: ['#1c2836', 30, 150], exposure: 1.35,
};

function flood(b: EnvBuilder, x: number, z: number, tx: number, tz: number, h = 9) {
  b.box('steel', x, 0, z, 0.24, h, 0.24, { tint: '#50575d' });
  const rot = Math.atan2(tx - x, tz - z);
  b.box('steel', x, h, z, 2.2, 0.5, 0.3, { rot, tint: '#33383c', collide: false });
  const ox = Math.sin(rot) * 0.17;
  const oz = Math.cos(rot) * 0.17;
  b.box('glow', x + ox, h + 0.07, z + oz, 2, 0.36, 0.04, { rot, tint: '#fff1d6', collide: false });
  b.light(x + ox * 4, h - 0.2, z + oz * 4, '#ffd9a0', 15, 34);
}

function stairs(b: EnvBuilder, x: number, z: number, dir: 1 | -1, top: number) {
  const n = Math.round(top / 0.2);
  for (let i = 0; i < n; i++) b.box('steel', x, 0, z + dir * i * 0.3, 1.5, (i + 1) * (top / n), 0.3, { tint: '#5a6167' });
}

/** ADVANCED TRAINING — terminal de fret de nuit, passerelles et cibles mobiles. */
export default function build(b: EnvBuilder) {
  b.spawn(0, 8.13);
  b.box('asphalt', 0, -0.2, -20, 150, 0.2, 150, { tint: '#d0d4d8', collide: false });
  for (const x of [-9, 0, 9]) b.box('paint', x, 0, -18, 0.14, 0.006, 56, { tint: '#b98f2d', collide: false });

  const red = '#8a372b';
  const blue = '#36546e';
  const green = '#41604f';
  const sand = '#a18c5b';
  const grey = '#7f878c';
  container(b, -6.4, 0, 0, 0, blue);
  container(b, -6.4, 2.6, 0.2, 0, grey);
  container(b, 6.6, 0, -1, 0, red);
  container(b, 9.4, 0, -1.2, 0, sand);
  container(b, 7.9, 2.6, -1, 0, green);
  container(b, -13, 0, -8, Math.PI / 2, sand);
  container(b, -13, 2.6, -8, Math.PI / 2, red);
  container(b, 3.4, 0, -12, Math.PI / 2 + 0.16, green);
  container(b, -5.4, 0, -16, 0.1, grey);
  container(b, 13, 0, -14, 0, blue);
  container(b, 13, 2.6, -14, 0, sand);
  container(b, -12.6, 0, -24, 0, green);
  container(b, -12.6, 2.6, -24, 0, blue);
  container(b, 0.6, 0, -28, Math.PI / 2, red);
  container(b, 0.6, 2.6, -28, Math.PI / 2, blue);
  container(b, 10.4, 0, -29, 0.3, grey);
  container(b, -5.6, 0, -37, Math.PI / 2, sand);
  container(b, 7.6, 0, -40, Math.PI / 2, green);
  container(b, 7.6, 2.6, -40, Math.PI / 2, red);

  // Passerelle praticable et ses escaliers
  const deck = 3;
  b.box('steel', 0, deck - 0.14, -20.6, 25, 0.14, 1.9, { tint: '#6a7177' });
  for (const x of [-12, -4, 4, 12]) for (const z of [-19.8, -21.4]) b.box('steel', x, 0, z, 0.14, deck - 0.14, 0.14, { tint: '#4c5257' });
  // Garde-corps : côté escaliers, ils laissent un passage à chaque extrémité.
  for (const [z, len] of [[-19.68, 16.8], [-21.52, 25]]) {
    b.box('steel', 0, deck + 1, z, len, 0.06, 0.05, { tint: '#b98f2d', collide: false });
    b.box('steel', 0, deck + 0.5, z, len, 0.04, 0.04, { tint: '#6a7177', collide: false });
    for (let i = 0; i <= 8; i++) b.box('steel', (i / 8 - 0.5) * len, deck, z, 0.05, 1, 0.05, { tint: '#6a7177', collide: false });
    b.barrier(0, z, len, 0.08, 1.05, deck);
  }
  stairs(b, -9.4, -15.2, -1, deck);
  stairs(b, 9.4, -15.2, -1, deck);

  // Portique de levage
  for (const x of [-17, 17]) for (const z of [-31, -36]) b.box('steel', x, 0, z, 0.7, 13, 0.7, { tint: '#a8832a' });
  for (const z of [-31, -36]) b.box('steel', 0, 13, z, 35, 0.9, 0.6, { tint: '#a8832a', collide: false });
  b.box('panel', 3, 11.2, -33.5, 2.6, 1.8, 3.4, { tint: '#c9ccce', collide: false });
  b.box('steel', 3, 7.6, -33.5, 0.08, 3.6, 0.08, { tint: '#333', collide: false });
  container(b, 3, 5, -33.5, Math.PI / 2, blue);

  jersey(b, -1.6, 0.4, Math.PI / 2);
  jersey(b, 2, -4.4, Math.PI / 2 + 0.15);
  jersey(b, -9.8, -12, 0.2);
  jersey(b, 8.6, -23.8, Math.PI / 2);
  jersey(b, -3.4, -24, 0.3);
  crate(b, 2.4, 0, -7.6, 1.2, 0.2);
  crate(b, -2.2, 0, -10, 1.1, 0.5);
  crate(b, -2.2, 1.1, -10, 0.7, 0.1);
  crate(b, 5, 0, -34, 1.2, 0.3);
  barrel(b, -9, 3.4);
  barrel(b, -9.6, 3.8, '#39434a');
  barrel(b, 4.4, -17.4, '#7a2a22');
  tires(b, 9.7, -9, 4);
  tires(b, -8.4, -31, 4);

  flood(b, -15.4, 4, 0, -10);
  flood(b, 15.4, 4, 0, -10);
  flood(b, -16, -19, 0, -24);
  flood(b, 16.4, -23, 0, -24);
  flood(b, -10, -44, 0, -30);
  flood(b, 13, -45, 2, -30);

  for (const s of [-1, 1]) b.box('concrete', s * 18, 0, -18, 0.4, 3.4, 60, { tint: '#7e868c' });
  b.box('concrete', 0, 0, 11.4, 36, 3.4, 0.4, { tint: '#7e868c' });
  b.box('concrete', 0, 0, -47.6, 36, 3.4, 0.4, { tint: '#7e868c' });
  b.barrier(-18, -18, 0.4, 60);
  b.barrier(18, -18, 0.4, 60);
  b.barrier(0, 11.4, 36, 0.4);
  b.barrier(0, -47.6, 36, 0.4);
  // Silhouettes de grues et d'entrepôts au loin
  for (const [x, z, w, h] of [[-60, -80, 40, 12], [10, -100, 60, 16], [70, -60, 30, 14], [-70, 10, 30, 11], [64, 30, 30, 12]]) b.box('panel', x, 0, z, w, h, 20, { tint: '#3c4750', collide: false });
  for (const x of [-34, 28]) {
    b.box('steel', x, 0, -78, 1.2, 34, 1.2, { tint: '#6b5a2a', collide: false });
    b.box('steel', x + 9, 30, -78, 34, 1, 1, { tint: '#6b5a2a', collide: false });
    b.box('glow', x, 34, -78, 0.5, 0.5, 0.5, { tint: '#ff3a30', collide: false });
  }

  b.zone(0, 0, -18, 30, 3.4, 48);
  b.zone(0, 0, -6, 14, 3.4, 16);
  b.zone(0, deck, -20.6, 23, 2.6, 1);
  b.zone(-13, 5.2, -8, 4.6, 2.4, 1.4);
  b.zone(7.9, 5.2, -1, 1.4, 2.2, 4.4);
  b.zone(0.6, 5.2, -28, 4.6, 2.4, 1.4);
  b.zone(7.6, 5.2, -40, 4.6, 2.4, 1.4);
}
