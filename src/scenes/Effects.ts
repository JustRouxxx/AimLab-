import * as THREE from 'three';

const PARTICLES = 140;
const DECALS = 48;
const TRACERS = 6;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Impacts, éclats et traçantes. Tout est préalloué : aucune allocation en jeu. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly bits: THREE.InstancedMesh;
  private readonly decals: THREE.InstancedMesh;
  private readonly tracers: { mesh: THREE.Mesh; life: number }[] = [];
  private readonly p = new Float32Array(PARTICLES * 8); // position, vitesse, vie, taille
  private nextBit = 0;
  private nextDecal = 0;
  private live = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly owned: { dispose(): void }[] = [];

  constructor(private readonly particles: boolean) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const bm = new THREE.MeshBasicMaterial();
    this.bits = new THREE.InstancedMesh(box, bm, PARTICLES);
    this.bits.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bits.setColorAt(0, new THREE.Color());
    this.bits.frustumCulled = false;
    this.bits.visible = false;
    for (let i = 0; i < PARTICLES; i++) this.bits.setMatrixAt(i, HIDDEN);

    const dg = new THREE.CircleGeometry(0.035, 10);
    const dm = new THREE.MeshBasicMaterial({ color: '#0d0e0f', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.decals = new THREE.InstancedMesh(dg, dm, DECALS);
    this.decals.frustumCulled = false;
    for (let i = 0; i < DECALS; i++) this.decals.setMatrixAt(i, HIDDEN);

    const tg = new THREE.BoxGeometry(0.012, 0.012, 1);
    const tm = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (let i = 0; i < TRACERS; i++) {
      const mesh = new THREE.Mesh(tg, tm);
      mesh.visible = false;
      this.tracers.push({ mesh, life: 0 });
      this.group.add(mesh);
    }
    this.group.add(this.bits, this.decals);
    this.owned.push(box, bm, dg, dm, tg, tm);
  }

  impact(at: THREE.Vector3, normal: THREE.Vector3) {
    this.q.setFromUnitVectors(this.v.set(0, 0, 1), normal);
    this.m.compose(this.s.copy(at).addScaledVector(normal, 0.004), this.q, this.v.set(1, 1, 1));
    this.decals.setMatrixAt(this.nextDecal, this.m);
    this.decals.instanceMatrix.needsUpdate = true;
    this.nextDecal = (this.nextDecal + 1) % DECALS;
    this.burst(at, '#a59c8b', 5, 2.2, 0.022, normal);
  }

  burst(at: THREE.Vector3, color: THREE.ColorRepresentation, count: number, speed: number, size: number, normal?: THREE.Vector3) {
    if (!this.particles) return;
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const k = this.nextBit;
      this.nextBit = (k + 1) % PARTICLES;
      const o = k * 8;
      this.v.randomDirection();
      if (normal) this.v.add(normal).normalize();
      const sp = speed * (0.4 + Math.random() * 0.8);
      this.p.set([at.x, at.y, at.z, this.v.x * sp, this.v.y * sp + 1, this.v.z * sp, 0.3 + Math.random() * 0.25, size * (0.6 + Math.random() * 0.8)], o);
      this.bits.setColorAt(k, c);
    }
    this.bits.instanceColor!.needsUpdate = true;
    this.live = 0.6;
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3) {
    const t = this.tracers.find((x) => !x.mesh.visible);
    if (!t) return;
    const d = from.distanceTo(to);
    if (d < 3) return;
    t.life = 0.045;
    t.mesh.visible = true;
    t.mesh.position.lerpVectors(from, to, 0.55);
    t.mesh.lookAt(to);
    t.mesh.scale.set(1, 1, d * 0.6);
  }

  update(dt: number) {
    for (const t of this.tracers)
      if (t.mesh.visible) {
        // Visible au moins une image, quelle que soit la fréquence d'affichage.
        if (t.life <= 0) t.mesh.visible = false;
        t.life -= dt;
      }
    this.live -= dt;
    this.bits.visible = this.live > 0;
    if (!this.bits.visible) return;
    this.q.identity();
    for (let i = 0; i < PARTICLES; i++) {
      const o = i * 8;
      const p = this.p;
      if (p[o + 6] <= 0) {
        this.bits.setMatrixAt(i, HIDDEN);
        continue;
      }
      p[o + 6] -= dt;
      p[o + 4] -= 11 * dt;
      for (let a = 0; a < 3; a++) p[o + a] += p[o + 3 + a] * dt;
      const s = p[o + 7] * Math.min(1, p[o + 6] * 6);
      this.m.makeScale(s, s, s).setPosition(p[o], p[o + 1], p[o + 2]);
      this.bits.setMatrixAt(i, this.m);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.bits.dispose();
    this.decals.dispose();
    this.owned.forEach((x) => x.dispose());
  }
}
