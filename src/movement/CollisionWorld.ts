/**
 * Monde de collision : des boîtes orientables autour de l'axe vertical.
 * Aucune dépendance à Three.js, donc testable et réutilisable partout.
 */
export interface Box {
  cx: number;
  cy: number;
  cz: number;
  hx: number;
  hy: number;
  hz: number;
  cos: number;
  sin: number;
  /** Bloque le joueur. */
  solid: boolean;
  /** Arrête les balles et le regard (faux pour les limites invisibles). */
  opaque: boolean;
}

export interface RayHit {
  t: number;
  nx: number;
  ny: number;
  nz: number;
}

const CELL = 4;

export class CollisionWorld {
  readonly boxes: Box[] = [];
  private grid = new Map<number, number[]>();
  private stamp = new Uint32Array(0);
  private tick = 0;

  constructor(readonly floorY = 0) {}

  add(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rot = 0, solid = true, opaque = true): Box {
    const box: Box = {
      cx, cy, cz,
      hx: sx / 2, hy: sy / 2, hz: sz / 2,
      cos: Math.cos(rot), sin: Math.sin(rot),
      solid,
      opaque,
    };
    const id = this.boxes.push(box) - 1;
    const ex = Math.abs(box.cos) * box.hx + Math.abs(box.sin) * box.hz;
    const ez = Math.abs(box.sin) * box.hx + Math.abs(box.cos) * box.hz;
    for (let i = Math.floor((cx - ex) / CELL); i <= Math.floor((cx + ex) / CELL); i++)
      for (let j = Math.floor((cz - ez) / CELL); j <= Math.floor((cz + ez) / CELL); j++) {
        const k = key(i, j);
        const list = this.grid.get(k);
        if (list) list.push(id);
        else this.grid.set(k, [id]);
      }
    return box;
  }

  /** Visite une seule fois chaque boîte proche du disque (x, z, r). */
  near(x: number, z: number, r: number, visit: (b: Box) => void) {
    this.beginVisit();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) this.visitCell(i, j, visit);
  }

  private beginVisit() {
    if (this.stamp.length < this.boxes.length) this.stamp = new Uint32Array(this.boxes.length);
    this.tick++;
  }

  private visitCell(i: number, j: number, visit: (b: Box) => void) {
    const list = this.grid.get(key(i, j));
    if (!list) return;
    for (const id of list) {
      if (this.stamp[id] === this.tick) continue;
      this.stamp[id] = this.tick;
      visit(this.boxes[id]);
    }
  }

  /** Premier impact du rayon (direction normalisée), sol compris. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): RayHit | null {
    let best = max;
    let hit: RayHit | null = null;
    if (dy < -1e-6) {
      const t = (this.floorY - oy) / dy;
      if (t >= 0 && t < best) {
        best = t;
        hit = { t, nx: 0, ny: 1, nz: 0 };
      }
    }
    const test = (b: Box) => {
      if (!b.opaque) return;
      const h = rayBox(b, ox, oy, oz, dx, dy, dz, best);
      if (h) {
        best = h.t;
        hit = h;
      }
    };
    // Parcours de grille (DDA) : seules les cellules traversées sont testées.
    this.beginVisit();
    let i = Math.floor(ox / CELL);
    let j = Math.floor(oz / CELL);
    const si = dx > 0 ? 1 : -1;
    const sj = dz > 0 ? 1 : -1;
    const di = dx === 0 ? Infinity : Math.abs(CELL / dx);
    const dj = dz === 0 ? Infinity : Math.abs(CELL / dz);
    let ti = dx === 0 ? Infinity : ((dx > 0 ? (i + 1) * CELL : i * CELL) - ox) / dx;
    let tj = dz === 0 ? Infinity : ((dz > 0 ? (j + 1) * CELL : j * CELL) - oz) / dz;
    let t = 0;
    while (t <= best) {
      this.visitCell(i, j, test);
      if (ti === Infinity && tj === Infinity) break;
      if (ti < tj) {
        t = ti;
        ti += di;
        i += si;
      } else {
        t = tj;
        tj += dj;
        j += sj;
      }
    }
    return hit;
  }

  /** Vrai si rien ne bloque le segment entre deux points. */
  visible(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-4) return true;
    return !this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.02);
  }

  /** Vrai si une sphère touche une boîte. */
  sphereBlocked(x: number, y: number, z: number, r: number): boolean {
    let blocked = y - r < this.floorY;
    this.near(x, z, r, (b) => {
      if (blocked || !b.opaque) return;
      const wx = x - b.cx;
      const wz = z - b.cz;
      const lx = Math.max(Math.abs(b.cos * wx - b.sin * wz) - b.hx, 0);
      const lz = Math.max(Math.abs(b.sin * wx + b.cos * wz) - b.hz, 0);
      const ly = Math.max(Math.abs(y - b.cy) - b.hy, 0);
      if (lx * lx + ly * ly + lz * lz < r * r) blocked = true;
    });
    return blocked;
  }
}

const key = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);

function rayBox(b: Box, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): RayHit | null {
  const wx = ox - b.cx;
  const wz = oz - b.cz;
  const o = [b.cos * wx - b.sin * wz, oy - b.cy, b.sin * wx + b.cos * wz];
  const d = [b.cos * dx - b.sin * dz, dy, b.sin * dx + b.cos * dz];
  const h = [b.hx, b.hy, b.hz];
  let near = -Infinity;
  let far = Infinity;
  let axis = 0;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (Math.abs(o[k]) > h[k]) return null;
      continue;
    }
    let t1 = (-h[k] - o[k]) / d[k];
    let t2 = (h[k] - o[k]) / d[k];
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > near) {
      near = t1;
      axis = k;
    }
    if (t2 < far) far = t2;
    if (near > far) return null;
  }
  if (near < 0 || near >= max) return null;
  const s = -Math.sign(d[axis]);
  if (axis === 1) return { t: near, nx: 0, ny: s, nz: 0 };
  // Normale locale ramenée dans le repère du monde.
  return axis === 0
    ? { t: near, nx: s * b.cos, ny: 0, nz: -s * b.sin }
    : { t: near, nx: s * b.sin, ny: 0, nz: s * b.cos };
}
