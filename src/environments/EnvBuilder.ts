import * as THREE from 'three';
import { CollisionWorld } from '@/movement/CollisionWorld';
import type { BuiltEnvironment, Lighting, SpawnZone } from './types';
import { makeSurface, type TextureId } from './textures';

export type MaterialId = TextureId | 'paint' | 'glass' | 'glow';

export interface BuildQuality {
  textureSize: number;
  normals: boolean;
  aoRays: number;
  cell: number;
  anisotropy: number;
}

interface BoxOpts {
  rot?: number;
  tint?: THREE.ColorRepresentation;
  /** Bloque le joueur. */
  solid?: boolean;
  /** Arrête les balles (et le joueur si `solid`). */
  collide?: boolean;
}

interface BakeLight {
  p: THREE.Vector3;
  c: THREE.Color;
  range: number;
}

interface PendingBox {
  mat: MaterialId;
  c: THREE.Vector3;
  s: THREE.Vector3;
  rot: number;
  tint: THREE.Color;
}

class Batch {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];
}

const breathe = () => new Promise<void>((r) => setTimeout(r));

/**
 * Assemble un décor : une seule géométrie par matériau (donc très peu d'appels
 * de dessin), des collisions générées avec les volumes, et une lumière
 * (occlusion et projecteurs) précalculée dans les couleurs des sommets.
 */
export class EnvBuilder {
  readonly world = new CollisionWorld();
  readonly zones: SpawnZone[] = [];
  private boxes: PendingBox[] = [];
  private lights: BakeLight[] = [];
  private batches = new Map<MaterialId, Batch>();
  private extras: THREE.Object3D[] = [];
  private disposables: { dispose(): void }[] = [];
  private spawnPoint = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(private q: BuildQuality) {}

  spawn(x: number, z: number, yaw = 0, y = 0) {
    this.spawnPoint = { x, y, z, yaw };
  }

  zone(x: number, y: number, z: number, w: number, h: number, d: number) {
    this.zones.push({ x, y, z, w, h, d });
  }

  /** Boîte posée sur `y`. Visuel et collision ne peuvent pas diverger. */
  box(mat: MaterialId, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: BoxOpts = {}) {
    this.boxes.push({ mat, c: new THREE.Vector3(x, y + sy / 2, z), s: new THREE.Vector3(sx, sy, sz), rot: o.rot ?? 0, tint: new THREE.Color(o.tint ?? '#ffffff') });
    if (o.collide !== false) this.world.add(x, y + sy / 2, z, sx, sy, sz, o.rot ?? 0, o.solid !== false);
  }

  /** Limite invisible : retient le joueur, laisse passer balles et regard. */
  barrier(x: number, z: number, sx: number, sz: number, h = 12, y = 0) {
    this.world.add(x, y + h / 2, z, sx, h, sz, 0, true, false);
  }

  /** Projecteur précalculé : aucun coût pendant le jeu. */
  light(x: number, y: number, z: number, color: string, intensity: number, reach: number) {
    this.lights.push({ p: new THREE.Vector3(x, y, z), c: new THREE.Color(color).multiplyScalar(intensity), range: reach });
  }

  /** Géométrie libre, placée puis fusionnée avec le reste du matériau. */
  mesh(mat: MaterialId, g: THREE.BufferGeometry, m: THREE.Matrix4, tint: THREE.ColorRepresentation = '#fff') {
    const b = this.batch(mat);
    const src = g.index ? g : g.clone();
    const p = src.attributes.position;
    const n = src.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const c = new THREE.Color(tint);
    const base = b.pos.length / 3;
    const v = new THREE.Vector3();
    const w = new THREE.Vector3();
    const size = this.tile(mat);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      b.pos.push(v.x, v.y, v.z);
      b.nor.push(w.x, w.y, w.z);
      const ax = Math.abs(w.x);
      const ay = Math.abs(w.y);
      const az = Math.abs(w.z);
      if (ay > ax && ay > az) b.uv.push(v.x / size, v.z / size);
      else if (ax > az) b.uv.push(v.z / size, v.y / size);
      else b.uv.push(v.x / size, v.y / size);
      // Occlusion approchée : plus sombre au ras du sol et sous les volumes.
      const ao = (0.62 + 0.38 * Math.min(1, v.y / 0.9)) * (0.8 + 0.2 * w.y);
      b.col.push(c.r * ao, c.g * ao, c.b * ao);
    }
    if (src.index) for (let i = 0; i < src.index.count; i++) b.idx.push(base + src.index.getX(i));
    else for (let i = 0; i < p.count; i++) b.idx.push(base + i);
    g.dispose();
  }

  place(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1) {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
  }

  cylinder(mat: MaterialId, x: number, y: number, z: number, r: number, h: number, tint: THREE.ColorRepresentation = '#fff', collide = true, seg = 16) {
    this.mesh(mat, new THREE.CylinderGeometry(r, r, h, seg), this.place(x, y + h / 2, z), tint);
    if (collide) this.world.add(x, y + h / 2, z, r * 1.8, h, r * 1.8);
  }

  /**
   * Mur percé d'ouvertures. `along` est l'axe du mur, les ouvertures sont
   * données en mètres depuis son début : { a, b } en longueur, { lo, hi } en hauteur.
   */
  wall(mat: MaterialId, along: 'x' | 'z', x: number, y: number, z: number, len: number, h: number, t: number, openings: { a: number; b: number; lo: number; hi: number }[] = [], tint: THREE.ColorRepresentation = '#fff') {
    const put = (a: number, b: number, lo: number, hi: number) => {
      if (b - a < 0.01 || hi - lo < 0.01) return;
      const m = (a + b) / 2 - len / 2;
      if (along === 'x') this.box(mat, x + m, y + lo, z, b - a, hi - lo, t, { tint });
      else this.box(mat, x, y + lo, z + m, t, hi - lo, b - a, { tint });
    };
    let c = 0;
    for (const o of [...openings].sort((p, q) => p.a - q.a)) {
      put(c, o.a, 0, h);
      put(o.a, o.b, 0, o.lo);
      put(o.a, o.b, o.hi, h);
      c = o.b;
    }
    put(c, len, 0, h);
  }

  /** Panneau texte (distances, repères). */
  sign(text: string, x: number, y: number, z: number, w: number, h: number, ry = 0, fg = '#f2f3f4', bg = '#17191b') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = Math.round((256 * h) / w);
    const g = c.getContext('2d')!;
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fg;
    let px = c.height * 0.72;
    const font = () => (g.font = `800 ${px}px "Archivo Variable", Arial, sans-serif`);
    font();
    const tw = g.measureText(text).width;
    if (tw > c.width * 0.88) {
      px *= (c.width * 0.88) / tw;
      font();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height * 0.54);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = this.q.anisotropy;
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
    const geo = new THREE.PlaneGeometry(w, h);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    this.extras.push(m);
    this.disposables.push(map, mat, geo);
  }

  private batch(id: MaterialId) {
    let b = this.batches.get(id);
    if (!b) this.batches.set(id, (b = new Batch()));
    return b;
  }

  private tile(id: MaterialId) {
    return TILE[id];
  }

  async build(lighting: Lighting, progress: (p: number) => void): Promise<BuiltEnvironment> {
    // Le sol fait office de premier occluseur via CollisionWorld.floorY.
    let done = 0;
    let last = performance.now();
    for (const b of this.boxes) {
      this.bakeBox(b, lighting);
      done++;
      if (performance.now() - last > 24) {
        progress((done / this.boxes.length) * 0.7);
        await breathe();
        last = performance.now();
      }
    }
    const root = new THREE.Group();
    const kinds = [...this.batches.entries()];
    for (const [i, [id, b]] of kinds.entries()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx);
      const mat = this.material(id);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = id !== 'glow' && id !== 'glass';
      mesh.receiveShadow = id !== 'glow';
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
      this.disposables.push(g, mat);
      progress(0.7 + (0.3 * (i + 1)) / kinds.length);
      await breathe();
    }
    for (const e of this.extras) root.add(e);
    const { disposables } = this;
    return { root, world: this.world, zones: this.zones, spawn: this.spawnPoint, lighting, dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  private material(id: MaterialId): THREE.Material {
    if (id === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    if (id === 'glass') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.65 });
    if (id === 'paint') return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    const s = makeSurface(id, this.q.textureSize, this.q.normals, this.q.anisotropy);
    this.disposables.push(s.map);
    if (s.normalMap) this.disposables.push(s.normalMap);
    return new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: s.roughness, metalness: s.metalness, vertexColors: true });
  }

  private bakeBox(b: PendingBox, light: Lighting) {
    const out = this.batch(b.mat);
    const cos = Math.cos(b.rot);
    const sin = Math.sin(b.rot);
    const size = this.tile(b.mat);
    const half = [b.s.x / 2, b.s.y / 2, b.s.z / 2];
    const biggest = Math.max(b.s.x, b.s.y, b.s.z);
    const cell = biggest > 40 ? Math.max(this.q.cell, 1.5) : this.q.cell;
    for (let axis = 0; axis < 3; axis++)
      for (const dir of [1, -1]) {
        // Face posée au sol : jamais visible.
        if (axis === 1 && dir < 0 && b.c.y - half[1] <= 0.01) continue;
        const ua = axis === 0 ? 2 : 0;
        const va = axis === 1 ? 2 : 1;
        const nu = Math.max(1, Math.min(60, Math.round((half[ua] * 2) / cell)));
        const nv = Math.max(1, Math.min(60, Math.round((half[va] * 2) / cell)));
        const base = out.pos.length / 3;
        const nl = [0, 0, 0];
        nl[axis] = dir;
        const nx = nl[0] * cos + nl[2] * sin;
        const nz = -nl[0] * sin + nl[2] * cos;
        const ny = nl[1];
        for (let j = 0; j <= nv; j++)
          for (let i = 0; i <= nu; i++) {
            const l = [0, 0, 0];
            l[axis] = half[axis] * dir;
            l[ua] = (i / nu - 0.5) * 2 * half[ua];
            l[va] = (j / nv - 0.5) * 2 * half[va];
            const X = b.c.x + l[0] * cos + l[2] * sin;
            const Y = b.c.y + l[1];
            const Z = b.c.z - l[0] * sin + l[2] * cos;
            out.pos.push(X, Y, Z);
            out.nor.push(nx, ny, nz);
            if (axis === 1) out.uv.push(X / size, Z / size);
            else out.uv.push((l[ua] + (axis === 0 ? b.c.z : b.c.x)) / size, Y / size);
            if (b.mat === 'glow') {
              out.col.push(b.tint.r, b.tint.g, b.tint.b);
              continue;
            }
            // Échantillon légèrement rentré vers le centre de la face, pour ne pas naître dans un mur voisin.
            const inset = (k: number) => Math.sign(l[k]) * Math.min(0.05, half[k] * 0.4);
            const du = inset(ua);
            const dv = inset(va);
            const o = [0, 0, 0];
            o[ua] = du;
            o[va] = dv;
            this.shade(out, X - (o[0] * cos + o[2] * sin), Y - o[1], Z - (-o[0] * sin + o[2] * cos), nx, ny, nz, b.tint, light);
          }
        const flip = (axis === 1 ? -1 : axis === 0 ? -1 : 1) * dir < 0;
        for (let j = 0; j < nv; j++)
          for (let i = 0; i < nu; i++) {
            const a = base + j * (nu + 1) + i;
            const c = a + nu + 1;
            if (flip) out.idx.push(a, c, a + 1, a + 1, c, c + 1);
            else out.idx.push(a, a + 1, c, a + 1, c + 1, c);
          }
      }
  }

  private shade(out: Batch, x: number, y: number, z: number, nx: number, ny: number, nz: number, tint: THREE.Color, light: Lighting) {
    const ox = x + nx * 0.03;
    const oy = Math.max(y + ny * 0.03, 0.03);
    const oz = z + nz * 0.03;
    const reach = light.indoor ? 2.2 : 3;
    let open = 0;
    let total = 0;
    for (let k = 0; k < this.q.aoRays; k++) {
      const [sx, sy, sz] = SPHERE[Math.floor((k * SPHERE.length) / this.q.aoRays)];
      // Hémisphère pondéré par le cosinus : normale + point de sphère.
      let dx = nx + sx * 0.96;
      let dy = ny + sy * 0.96;
      let dz = nz + sz * 0.96;
      const l = 1 / Math.hypot(dx, dy, dz);
      dx *= l;
      dy *= l;
      dz *= l;
      total++;
      const h = this.world.raycast(ox, oy, oz, dx, dy, dz, reach);
      open += h ? (h.t / reach) ** 0.7 : 1;
    }
    const ao = 0.22 + 0.78 * (total ? open / total : 1);
    let r = ao;
    let g = ao;
    let b = ao;
    for (const L of this.lights) {
      const lx = L.p.x - ox;
      const ly = L.p.y - oy;
      const lz = L.p.z - oz;
      const d = Math.hypot(lx, ly, lz);
      if (d > L.range || d < 0.01) continue;
      const ndl = (lx * nx + ly * ny + lz * nz) / d;
      if (ndl <= 0 || !this.world.visible(ox, oy, oz, L.p.x, L.p.y, L.p.z)) continue;
      const f = (1 - d / L.range) ** 2 * ndl;
      r += L.c.r * f;
      g += L.c.g * f;
      b += L.c.b * f;
    }
    out.col.push(tint.r * r, tint.g * g, tint.b * b);
  }
}

const TILE: Record<MaterialId, number> = {
  concrete: 3, asphalt: 4, dirt: 6, plaster: 4, brick: 1.6, corrugated: 1.2, steel: 2, wood: 2.4, panel: 2, fabric: 0.6, paint: 1, glass: 1, glow: 1,
};

/** Points répartis sur la sphère (spirale de Fibonacci), dans un ordre dispersé. */
const SPHERE: [number, number, number][] = Array.from({ length: 24 }, (_, i) => {
  const k = (i * 7) % 24;
  const y = 1 - (2 * (k + 0.5)) / 24;
  const r = Math.sqrt(1 - y * y);
  const a = k * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
