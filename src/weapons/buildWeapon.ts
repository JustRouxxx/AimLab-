import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '@/utils/math';
import type { WeaponId } from './catalog';

type Mat = 'polymer' | 'metal' | 'steel' | 'accent' | 'glove' | 'sleeve' | 'glass';

export interface WeaponModel {
  root: THREE.Group;
  /** Centre de l'optique : amené sur l'axe de la caméra en visée. */
  sight: THREE.Vector3;
  muzzle: THREE.Vector3;
  /** Pièce qui recule au tir. */
  slide: THREE.Group;
  magazine: THREE.Group;
  leftHand: THREE.Group;
  triangles: number;
  dispose: () => void;
}

/** Grain fin des polymères, généré une seule fois. */
function grain() {
  const n = 128;
  const rng = mulberry32(5);
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    d[i * 4] = 128 + (rng() - 0.5) * 50;
    d[i * 4 + 1] = 128 + (rng() - 0.5) * 50;
    d[i * 4 + 2] = 255;
    d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(14, 14);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Assembleur. Les pièces sont dessinées de profil : (avant, hauteur) en mètres,
 * puis extrudées en largeur avec un chanfrein. Le canon pointe vers -Z.
 */
class Kit {
  private parts = new Map<THREE.Group, Map<Mat, THREE.BufferGeometry[]>>();
  constructor(
    readonly root: THREE.Group,
    readonly hands: boolean,
  ) {}

  private push(g: THREE.BufferGeometry, mat: Mat, to: THREE.Group) {
    const flat = g.index ? g.toNonIndexed() : g;
    let m = this.parts.get(to);
    if (!m) this.parts.set(to, (m = new Map()));
    const list = m.get(mat) ?? [];
    list.push(flat);
    m.set(mat, list);
  }

  profile(mat: Mat, pts: [number, number][], width: number, o: { x?: number; bevel?: number; to?: THREE.Group; holes?: [number, number][][] } = {}) {
    const s = new THREE.Shape(pts.map(([f, y]) => new THREE.Vector2(f, y)));
    for (const h of o.holes ?? []) s.holes.push(new THREE.Path(h.map(([f, y]) => new THREE.Vector2(f, y))));
    const b = o.bevel ?? 0.003;
    const depth = Math.max(0.001, width - 2 * b);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    g.rotateY(Math.PI / 2);
    g.translate(o.x ?? 0, 0, 0);
    this.push(g, mat, o.to ?? this.root);
  }

  /** Crosse : modélisée pour l'armurerie, hors champ à la première personne. */
  stock(draw: () => void) {
    if (!this.hands) draw();
  }

  /** Boîte : f = avant, y = bas. */
  box(mat: Mat, f: number, y: number, len: number, h: number, w: number, o: { x?: number; bevel?: number; to?: THREE.Group } = {}) {
    this.profile(mat, [[f, y], [f + len, y], [f + len, y + h], [f, y + h]], w, { bevel: 0.0015, ...o });
  }

  tube(mat: Mat, f: number, y: number, len: number, r: number, o: { x?: number; r2?: number; to?: THREE.Group; seg?: number } = {}) {
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, len, o.seg ?? 18);
    g.rotateX(-Math.PI / 2);
    g.translate(o.x ?? 0, y, -(f + len / 2));
    this.push(g, mat, o.to ?? this.root);
  }

  geo(mat: Mat, g: THREE.BufferGeometry, to?: THREE.Group) {
    this.push(g, mat, to ?? this.root);
  }

  /** Rail supérieur cranté. */
  rail(f0: number, f1: number, y: number) {
    this.box('metal', f0, y, f1 - f0, 0.005, 0.021);
    for (let f = f0 + 0.004; f < f1 - 0.006; f += 0.0105) this.box('metal', f, y + 0.0045, 0.0056, 0.005, 0.021, { bevel: 0.0008 });
  }

  /** Viseur point rouge ouvert ; renvoie son centre optique. */
  redDot(f: number, y: number) {
    const cy = y + 0.032;
    this.box('metal', f - 0.024, y, 0.05, 0.012, 0.03);
    const frame = (hw: number, lo: number, hi: number, c: number) => {
      const p = new THREE.Shape();
      p.moveTo(-hw + c, lo).lineTo(hw - c, lo).lineTo(hw, lo + c).lineTo(hw, hi - c).lineTo(hw - c, hi).lineTo(-hw + c, hi).lineTo(-hw, hi - c).lineTo(-hw, lo + c);
      return p;
    };
    const outer = frame(0.0215, y + 0.01, cy + 0.02, 0.006);
    outer.holes.push(frame(0.0178, y + 0.0145, cy + 0.0165, 0.005));
    const g = new THREE.ExtrudeGeometry(outer, { depth: 0.024, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.001, bevelSegments: 1 });
    g.translate(0, 0, -f - 0.012);
    this.geo('metal', g);
    const lens = new THREE.PlaneGeometry(0.035, 0.034);
    lens.translate(0, cy + 0.0005, -f - 0.006);
    this.geo('glass', lens);
    this.tube('steel', f - 0.012, y + 0.006, 0.006, 0.004, { x: 0.016 });
    return new THREE.Vector3(0, cy, -f);
  }

  /** Main droite autour d'une poignée centrée en (f, y), inclinée de `tilt`. */
  rightHand(f: number, y: number, tilt: number) {
    if (!this.hands) return;
    const m = new THREE.Matrix4().makeRotationX(tilt).setPosition(0, y, -f);
    const add = (mat: Mat, g: THREE.BufferGeometry) => this.geo(mat, g.applyMatrix4(m));
    for (let i = 0; i < 3; i++) {
      const g = new THREE.TorusGeometry(0.0285 - i * 0.0012, 0.0102 - i * 0.0004, 8, 14, Math.PI * 1.35);
      g.rotateX(Math.PI / 2);
      g.rotateY(-Math.PI * 0.12);
      g.scale(0.92, 1, 1.12);
      g.translate(0, 0.004 - i * 0.0205, -0.002);
      add('glove', g);
    }
    // Index posé le long de la carcasse
    add('glove', capsule(0.0092, 0.052, [0.026, 0.028, -0.036], [Math.PI / 2, 0, 0]));
    add('glove', capsule(0.024, 0.045, [0.006, -0.012, 0.034], [0.15, 0, 0]).scale(1, 1, 1));
    add('glove', capsule(0.0105, 0.045, [-0.027, 0.018, 0.0], [Math.PI / 2 - 0.25, 0, 0.1]));
    add('glove', capsule(0.026, 0.02, [0.01, -0.035, 0.06], [1, 0, 0]));
    add('metal', new THREE.BoxGeometry(0.012, 0.03, 0.03).translate(0.033, -0.004, 0.032));
    add('sleeve', limb([0.012, -0.052, 0.085], [0.085, -0.27, 0.4], 0.034, 0.052));
  }

  /** Main gauche sous le garde-main, dans son propre groupe pour le rechargement. */
  leftHand(to: THREE.Group, f: number, y: number, r: number) {
    if (!this.hands) return;
    for (let i = 0; i < 4; i++) {
      const g = new THREE.TorusGeometry(r + 0.004, 0.0104, 8, 14, Math.PI * 1.02);
      g.rotateZ(Math.PI * 1.08);
      g.scale(1, 1.12, 1);
      g.translate(0, y, -f - 0.034 + i * 0.0212);
      this.geo('glove', g, to);
    }
    this.geo('glove', capsule(0.021, 0.05, [-0.006, y - r - 0.012, -f + 0.004], [Math.PI / 2, 0, 0]), to);
    this.geo('glove', capsule(0.0108, 0.042, [-r - 0.004, y + 0.012, -f + 0.006], [Math.PI / 2 - 0.2, 0, 0]), to);
    this.geo('glove', capsule(0.024, 0.03, [-0.02, y - r - 0.03, -f + 0.05], [0.9, 0, 0.3]), to);
    this.geo('sleeve', limb([-0.026, y - r - 0.042, -f + 0.066], [-0.2, -0.3, 0.2], 0.032, 0.052), to);
  }

  finish(materials: Record<Mat, THREE.Material>) {
    let triangles = 0;
    const geos: THREE.BufferGeometry[] = [];
    for (const [group, byMat] of this.parts)
      for (const [mat, list] of byMat) {
        const g = mergeGeometries(list)!;
        list.forEach((x) => x.dispose());
        triangles += g.attributes.position.count / 3;
        geos.push(g);
        const mesh = new THREE.Mesh(g, materials[mat]);
        mesh.frustumCulled = false;
        if (mat === 'glass') mesh.renderOrder = 2;
        group.add(mesh);
      }
    return { triangles, dispose: () => geos.forEach((g) => g.dispose()) };
  }
}

type V3 = [number, number, number];
const capsule = (r: number, l: number, p: V3, rot: V3) => new THREE.CapsuleGeometry(r, l, 5, 12).rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...p);

function limb(a: V3, b: V3, r0: number, r1: number) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r1, r0, d.length(), 16, 6);
  // Plis de manche : légère ondulation du rayon.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + Math.sin(p.getY(i) * 90 + p.getX(i) * 30) * 0.035;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(...A.add(B).multiplyScalar(0.5).toArray());
}

const grip = (f: number, top: number): [number, number][] => [[f - 0.022, top], [f + 0.022, top], [f + 0.012, top - 0.05], [f - 0.006, top - 0.102], [f - 0.05, top - 0.096], [f - 0.036, top - 0.045]];

function guard(k: Kit, f: number, y: number) {
  k.profile('polymer', [[f, y], [f + 0.062, y], [f + 0.062, y - 0.006], [f + 0.05, y - 0.034], [f + 0.012, y - 0.034], [f, y - 0.012]], 0.012, { holes: [[[f + 0.005, y - 0.003], [f + 0.056, y - 0.003], [f + 0.046, y - 0.029], [f + 0.015, y - 0.029]]], bevel: 0.0012 });
  k.profile('metal', [[f + 0.028, y], [f + 0.034, y], [f + 0.03, y - 0.022], [f + 0.025, y - 0.022]], 0.006, { bevel: 0.001 });
}

interface Shape {
  sight: THREE.Vector3;
  muzzle: THREE.Vector3;
}

const BUILDERS: Record<WeaponId, (k: Kit, g: { slide: THREE.Group; mag: THREE.Group; left: THREE.Group }) => Shape> = {
  /** Compact anguleux : carter bas, garde-main ajouré, chargeur droit fin, silencieux court. */
  sp46(k, g) {
    k.profile('polymer', [[-0.062, 0], [0.128, 0], [0.128, 0.03], [0.118, 0.044], [-0.05, 0.044], [-0.07, 0.03]], 0.04);
    k.profile('metal', [[-0.072, 0.04], [0.15, 0.04], [0.15, 0.076], [0.138, 0.084], [-0.058, 0.084], [-0.072, 0.07]], 0.038);
    k.profile('accent', [[0.148, 0.026], [0.318, 0.034], [0.33, 0.046], [0.33, 0.074], [0.32, 0.083], [0.148, 0.083]], 0.043, { bevel: 0.005 });
    for (let i = 0; i < 4; i++) for (const x of [-0.0215, 0.0215]) k.profile('metal', [[0.168 + i * 0.038, 0.052], [0.19 + i * 0.038, 0.052], [0.196 + i * 0.038, 0.064], [0.174 + i * 0.038, 0.064]], 0.003, { x, bevel: 0.0006 });
    k.profile('polymer', [[0.066, 0.002], [0.122, 0.002], [0.126, -0.032], [0.07, -0.038]], 0.034);
    k.profile('polymer', grip(-0.012, 0.004), 0.032, { bevel: 0.007 });
    guard(k, 0.008, 0.002);
    // Crosse squelette
    k.stock(() => {
      k.box('metal', -0.105, 0.048, 0.036, 0.024, 0.026);
      k.profile('polymer', [[-0.1, 0.074], [-0.262, 0.074], [-0.274, 0.064], [-0.274, -0.052], [-0.25, -0.056], [-0.17, 0.018], [-0.1, 0.04]], 0.03, { bevel: 0.005, holes: [[[-0.13, 0.058], [-0.244, 0.058], [-0.25, 0.05], [-0.25, -0.016], [-0.18, 0.036]]] });
      k.box('sleeve', -0.284, -0.054, 0.012, 0.124, 0.034, { bevel: 0.004 });
    });
    k.tube('metal', 0.33, 0.06, 0.03, 0.0085);
    k.tube('polymer', 0.352, 0.06, 0.115, 0.0172);
    for (let i = 0; i < 4; i++) k.tube('metal', 0.372 + i * 0.022, 0.06, 0.005, 0.0178);
    k.rail(-0.05, 0.32, 0.083);
    k.box('steel', 0.03, 0.052, 0.058, 0.019, 0.004, { x: 0.0185, to: g.slide });
    k.box('steel', 0.112, 0.062, 0.014, 0.01, 0.022, { x: -0.028, to: g.slide });
    for (const f of [-0.03, 0.1]) for (const x of [-0.0205, 0.0205]) k.geo('steel', new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10).rotateZ(Math.PI / 2).translate(x, 0.02, -f));
    k.profile('metal', [[0.074, 0], [0.114, 0], [0.128, -0.15], [0.09, -0.156]], 0.02, { to: g.mag });
    k.profile('polymer', [[0.086, -0.148], [0.133, -0.142], [0.134, -0.158], [0.087, -0.165]], 0.026, { to: g.mag });
    for (let i = 0; i < 4; i++) k.profile('polymer', [[0.09 + i * 0.0035, -0.05 - i * 0.024], [0.112 + i * 0.0025, -0.046 - i * 0.024], [0.112 + i * 0.0025, -0.05 - i * 0.024], [0.09 + i * 0.0035, -0.054 - i * 0.024]], 0.022, { to: g.mag, bevel: 0.0006 });
    k.rightHand(-0.018, -0.035, -0.22);
    k.leftHand(g.left, 0.236, 0.052, 0.026);
    return { sight: k.redDot(0.05, 0.092), muzzle: new THREE.Vector3(0, 0.06, -0.47) };
  },

  /** Massif et droit : boîtier polymère haut, gros chargeur, crosse pliante, canon court. */
  sk45(k, g) {
    k.profile('polymer', [[-0.09, 0.02], [0.2, 0.014], [0.232, 0.03], [0.24, 0.075], [0.226, 0.09], [-0.084, 0.09], [-0.094, 0.078]], 0.048, { bevel: 0.006 });
    k.profile('polymer', [[-0.07, -0.004], [0.13, -0.004], [0.134, 0.026], [-0.08, 0.03]], 0.044, { bevel: 0.004 });
    for (const x of [-0.0245, 0.0245]) {
      k.profile('metal', [[-0.05, 0.062], [0.19, 0.058], [0.2, 0.066], [0.19, 0.074], [-0.05, 0.074]], 0.003, { x, bevel: 0.0008 });
      for (let i = 0; i < 3; i++) k.profile('metal', [[0.148 + i * 0.024, 0.026], [0.16 + i * 0.024, 0.026], [0.168 + i * 0.024, 0.048], [0.156 + i * 0.024, 0.048]], 0.003, { x, bevel: 0.0006 });
      k.geo('steel', new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 10).rotateZ(Math.PI / 2).translate(x * 0.94, 0.012, 0.046));
    }
    k.profile('polymer', [[0.058, 0], [0.126, 0], [0.13, -0.046], [0.064, -0.05]], 0.044, { bevel: 0.004 });
    k.profile('polymer', grip(-0.018, 0.002), 0.036, { bevel: 0.008 });
    guard(k, 0, -0.002);
    k.stock(() => {
      k.box('metal', -0.115, 0.026, 0.03, 0.05, 0.034);
      k.profile('polymer', [[-0.11, 0.076], [-0.29, 0.066], [-0.302, 0.052], [-0.302, -0.058], [-0.278, -0.064], [-0.225, -0.03], [-0.11, 0.028]], 0.026, { bevel: 0.006, holes: [[[-0.14, 0.056], [-0.268, 0.048], [-0.274, 0.04], [-0.274, -0.028], [-0.23, -0.002], [-0.14, 0.04]]] });
      k.box('sleeve', -0.313, -0.062, 0.013, 0.126, 0.032, { bevel: 0.004 });
    });
    k.tube('metal', 0.235, 0.056, 0.026, 0.0165);
    k.tube('metal', 0.258, 0.056, 0.05, 0.011);
    k.tube('metal', 0.3, 0.056, 0.03, 0.0148, { seg: 8 });
    k.rail(-0.05, 0.2, 0.089);
    k.box('steel', 0.03, 0.036, 0.062, 0.02, 0.004, { x: 0.0235, to: g.slide });
    k.box('steel', 0.14, 0.072, 0.012, 0.012, 0.03, { x: -0.034, to: g.slide });
    k.profile('metal', [[0.066, 0], [0.12, 0], [0.128, -0.178], [0.074, -0.182]], 0.028, { to: g.mag });
    k.box('polymer', 0.07, -0.194, 0.064, 0.015, 0.034, { to: g.mag });
    for (let i = 0; i < 5; i++) k.box('glass', 0.112 + i * 0.001, -0.07 - i * 0.022, 0.007, 0.012, 0.0295, { to: g.mag, bevel: 0.0005 });
    k.rightHand(-0.024, -0.037, -0.22);
    k.leftHand(g.left, 0.182, 0.044, 0.031);
    return { sight: k.redDot(0.03, 0.098), muzzle: new THREE.Vector3(0, 0.056, -0.335) };
  },

  /** Fusil modulaire : long garde-main, chargeur courbe, crosse réglable. */
  rm5(k, g) {
    k.profile('metal', [[-0.074, 0.036], [0.146, 0.036], [0.146, 0.078], [0.136, 0.084], [-0.066, 0.084], [-0.078, 0.072]], 0.038);
    k.profile('metal', [[-0.076, 0.004], [0.118, 0.0], [0.126, 0.038], [-0.082, 0.038]], 0.036, { bevel: 0.004 });
    k.profile('metal', [[0.056, 0.004], [0.122, 0.004], [0.124, -0.03], [0.06, -0.034]], 0.034);
    k.profile('accent', [[0.144, 0.03], [0.44, 0.034], [0.452, 0.044], [0.452, 0.076], [0.442, 0.084], [0.144, 0.084]], 0.044, { bevel: 0.006 });
    for (let i = 0; i < 7; i++) for (const x of [-0.022, 0.022]) k.box('metal', 0.166 + i * 0.039, 0.052, 0.027, 0.01, 0.003, { x, bevel: 0.0008 });
    k.profile('polymer', grip(-0.02, 0.006), 0.031, { bevel: 0.007 });
    guard(k, 0, 0.002);
    k.stock(() => {
      k.tube('metal', -0.2, 0.052, 0.13, 0.014);
      k.profile('polymer', [[-0.135, 0.078], [-0.278, 0.078], [-0.29, 0.068], [-0.29, -0.06], [-0.268, -0.064], [-0.215, 0.0], [-0.135, 0.028]], 0.036, { bevel: 0.007 });
      k.box('sleeve', -0.301, -0.062, 0.013, 0.138, 0.036, { bevel: 0.004 });
    });
    k.tube('metal', 0.45, 0.058, 0.085, 0.0085);
    k.tube('metal', 0.525, 0.058, 0.046, 0.0128);
    for (let i = 0; i < 3; i++) k.box('steel', 0.534 + i * 0.011, 0.066, 0.005, 0.006, 0.012, { bevel: 0.0005 });
    k.rail(-0.06, 0.44, 0.083);
    k.box('steel', 0.028, 0.05, 0.062, 0.018, 0.004, { x: 0.0185, to: g.slide });
    k.box('steel', -0.09, 0.07, 0.024, 0.01, 0.034, { to: g.slide });
    const curve = (o: number): [number, number][] => [[0.06 + o, 0], [0.116 - o, 0], [0.12 - o, -0.06], [0.134 - o, -0.12], [0.15 - o, -0.156], [0.096 + o, -0.172], [0.078 + o, -0.13], [0.064 + o, -0.07]];
    k.profile('polymer', curve(0), 0.022, { to: g.mag });
    k.profile('metal', curve(0.012), 0.025, { to: g.mag, bevel: 0.001 });
    k.rightHand(-0.026, -0.033, -0.22);
    k.leftHand(g.left, 0.29, 0.055, 0.027);
    return { sight: k.redDot(0.05, 0.092), muzzle: new THREE.Vector3(0, 0.058, -0.575) };
  },

  /** Pistolet : culasse mobile, carcasse polymère, mini point rouge. */
  px9(k, g) {
    k.profile('metal', [[-0.075, 0.03], [0.118, 0.03], [0.122, 0.04], [0.114, 0.06], [-0.068, 0.06], [-0.077, 0.05]], 0.027, { to: g.slide, bevel: 0.004 });
    for (let i = 0; i < 6; i++) for (const x of [-0.0136, 0.0136]) k.profile('steel', [[-0.062 + i * 0.0065, 0.034], [-0.0595 + i * 0.0065, 0.034], [-0.0565 + i * 0.0065, 0.056], [-0.059 + i * 0.0065, 0.056]], 0.0012, { x, to: g.slide, bevel: 0.0002 });
    k.box('steel', 0.018, 0.043, 0.038, 0.013, 0.003, { x: 0.0128, to: g.slide });
    k.profile('polymer', [[-0.068, 0.012], [0.102, 0.008], [0.106, 0.03], [-0.074, 0.031]], 0.025, { bevel: 0.003 });
    k.profile('polymer', [[-0.076, 0.026], [-0.018, 0.016], [-0.026, -0.04], [-0.034, -0.1], [-0.084, -0.094], [-0.07, -0.04]], 0.029, { bevel: 0.007 });
    guard(k, -0.012, 0.012);
    k.tube('steel', 0.112, 0.045, 0.014, 0.0072);
    k.box('metal', 0.05, -0.002, 0.044, 0.012, 0.018);
    k.profile('metal', [[-0.066, -0.09], [-0.036, -0.092], [-0.034, -0.108], [-0.09, -0.103], [-0.086, -0.092]], 0.026, { to: g.mag });
    k.rightHand(-0.05, -0.028, -0.18);
    if (!k.hands) return { sight: k.redDot(-0.04, 0.059), muzzle: new THREE.Vector3(0, 0.045, -0.128) };
    // Prise à deux mains : la gauche enveloppe la droite.
    for (let i = 0; i < 3; i++) k.geo('glove', new THREE.TorusGeometry(0.041, 0.0102, 8, 14, Math.PI * 1.1).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.35).translate(-0.002, -0.03 - i * 0.0205, 0.046), g.left);
    k.geo('glove', capsule(0.022, 0.045, [-0.034, -0.045, 0.062], [0.2, 0, 0]), g.left);
    k.geo('glove', capsule(0.0105, 0.045, [-0.025, 0.006, 0.012], [Math.PI / 2, 0, 0]), g.left);
    k.geo('sleeve', limb([-0.04, -0.075, 0.095], [-0.2, -0.29, 0.36], 0.033, 0.052), g.left);
    return { sight: k.redDot(-0.04, 0.059), muzzle: new THREE.Vector3(0, 0.045, -0.128) };
  },
};

export function buildWeapon(id: WeaponId, hands = true): WeaponModel {
  const root = new THREE.Group();
  const slide = new THREE.Group();
  const magazine = new THREE.Group();
  const leftHand = new THREE.Group();
  root.add(slide, magazine, leftHand);
  const k = new Kit(root, hands);
  const shape = BUILDERS[id](k, { slide, mag: magazine, left: leftHand });
  const n = grain();
  const std = (color: string, roughness: number, metalness: number, bump = 0.35) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, normalMap: bump ? n : null, normalScale: new THREE.Vector2(bump, bump) });
  const accent: Record<WeaponId, string> = { sp46: '#6f6350', sk45: '#3c4043', rm5: '#4b5247', px9: '#3c4043' };
  const mats: Record<Mat, THREE.Material> = {
    polymer: std('#25282b', 0.62, 0.05, 0.5),
    metal: std('#33373b', 0.38, 0.75, 0.12),
    steel: std('#8b9197', 0.3, 0.9, 0.08),
    accent: std(accent[id], 0.58, 0.12, 0.4),
    glove: std('#2c2f2d', 0.92, 0, 0.9),
    sleeve: std('#4f5546', 0.98, 0, 0.9),
    glass: new THREE.MeshStandardMaterial({ color: '#7fa7b8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
  };
  const done = k.finish(mats);
  return {
    root, slide, magazine, leftHand, ...shape,
    triangles: done.triangles,
    dispose: () => {
      done.dispose();
      n.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}
