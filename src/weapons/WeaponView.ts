import * as THREE from 'three';
import type { CameraRig } from '@/camera/CameraRig';
import type { MovementController } from '@/movement/MovementController';
import { clamp, damp, smooth, Spring } from '@/utils/math';
import { buildWeapon, type WeaponModel } from './buildWeapon';
import type { WeaponController } from './WeaponController';

const HIP = new THREE.Vector3(0.115, -0.15, -0.33);
const VIEW_FOV = 52;

/**
 * Arme à l'écran, dans sa propre scène : elle ne traverse jamais les murs et
 * n'est pas déformée par le FOV. Chaque animation est une couche pondérée
 * ajoutée à la pose de base, ce qui évite les conflits entre elles.
 */
export class WeaponView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(VIEW_FOV, 16 / 9, 0.01, 5);
  readonly model: WeaponModel;
  private readonly rig = new THREE.Group();
  private readonly key = new THREE.DirectionalLight('#fff', 1);
  private readonly fill = new THREE.HemisphereLight('#fff', '#444', 1);
  private readonly flash: THREE.Mesh;
  private readonly dot: THREE.Mesh;
  private readonly sun = new THREE.Vector3();
  private flashTime = 0;
  private kick = new Spring(24);
  private rise = new Spring(20);
  private cycle = 0;
  private swayX = 0;
  private swayY = 0;
  private sprint = 0;
  private tac = 0;
  private slide = 0;
  private air = 0;
  private raise = 0;
  private lastYaw: number | null = null;
  private lastPitch = 0;
  private readonly disposables: { dispose(): void }[] = [];

  constructor(
    private weapon: WeaponController,
    env: THREE.Texture | null,
    light: { sun: number; sunColor: string; sky: string; ground: string; hemi: number; dir: [number, number, number] },
  ) {
    this.model = buildWeapon(weapon.stats.id);
    this.rig.add(this.model.root);
    this.scene.add(this.rig, this.key, this.fill);
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.85;
    this.key.color.set(light.sunColor);
    this.key.intensity = 0.6 + light.sun * 0.65;
    this.fill.color.set(light.sky);
    this.fill.groundColor.set(light.ground);
    this.fill.intensity = 0.35 + light.hemi * 0.35;
    this.sun.set(...light.dir).normalize();

    const tex = flashTexture();
    const fm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const fg = new THREE.PlaneGeometry(0.2, 0.2);
    this.flash = new THREE.Mesh(fg, fm);
    this.flash.position.copy(this.model.muzzle).z -= 0.03;
    this.flash.visible = false;
    this.model.root.add(this.flash);

    // Point rouge « collimaté » : il reste sur l'axe de visée même si le boîtier bouge.
    const dg = new THREE.CircleGeometry(0.0011, 16);
    const dm = new THREE.MeshBasicMaterial({ color: '#ff2a20', depthTest: false, transparent: true, toneMapped: false });
    this.dot = new THREE.Mesh(dg, dm);
    this.dot.position.z = -0.3;
    this.dot.renderOrder = 5;
    this.dot.visible = false;
    this.scene.add(this.dot);
    this.disposables.push(tex, fm, fg, dg, dm);
  }

  fired(recoil: number) {
    this.kick.kick(1.5);
    this.rise.kick(0.5 + recoil * 0.7);
    this.cycle = 1;
    this.flashTime = 0.032;
    this.flash.rotation.z = Math.random() * Math.PI;
    this.flash.scale.setScalar(0.75 + Math.random() * 0.5);
  }

  update(dt: number, cam: CameraRig, m: MovementController, bobScale: number) {
    const w = this.weapon;
    const ads = smooth(w.ads);
    const free = 1 - ads;
    const reload = w.reloading >= 0 ? w.reloading : -1;

    // Retard de l'arme sur la rotation : donne du poids sans toucher à la visée.
    if (this.lastYaw === null) this.lastYaw = cam.yaw;
    const rate = 1 / Math.max(dt, 1e-3);
    const vy = clamp((cam.yaw - this.lastYaw) * rate, -9, 9);
    const vp = clamp((cam.pitch - this.lastPitch) * rate, -9, 9);
    this.lastYaw = cam.yaw;
    this.lastPitch = cam.pitch;
    this.swayX = damp(this.swayX, vy, 13, dt);
    this.swayY = damp(this.swayY, vp, 13, dt);

    this.sprint = damp(this.sprint, m.sprinting && reload < 0 ? 1 : 0, 13, dt);
    this.tac = damp(this.tac, m.state === 'tacsprint' && reload < 0 ? 1 : 0, 11, dt);
    this.slide = damp(this.slide, m.state === 'slide' ? 1 : 0, 13, dt);
    this.air = damp(this.air, m.grounded ? 0 : clamp(m.vy / 6, -1, 1), 10, dt);
    this.raise = damp(this.raise, 1, 9, dt);
    this.kick.update(0, dt);
    this.rise.update(0, dt);
    this.cycle = Math.max(0, this.cycle - dt * 18);

    const run = this.sprint * free;
    const tac = this.tac * free;
    const ph = cam.bobPhase;
    const amp = cam.bobAmount * (free * 0.94 + 0.06) * (0.35 + bobScale);
    const bx = Math.sin(ph) * amp * (0.007 + run * 0.016);
    const by = -Math.abs(Math.cos(ph)) * amp * (0.007 + run * 0.012);

    const s = this.model.sight;
    const sway = 0.0016 * free + 0.0001;
    const p = this.rig.position;
    p.set(
      HIP.x * free - s.x * ads + bx + this.swayX * sway - run * 0.015 + tac * 0.09 + this.slide * free * 0.02,
      HIP.y * free - s.y * ads + by - this.swayY * sway - run * 0.03 - tac * 0.03 - this.air * 0.012 * free - (1 - this.raise) * 0.22,
      HIP.z * free + (-0.31 - s.z) * ads + this.kick.x * (0.32 - ads * 0.12) + run * 0.03 - tac * 0.06,
    );
    const r = this.rig.rotation;
    r.order = 'YXZ';
    r.set(
      this.rise.x * 0.5 * (1 - ads * 0.82) - this.swayY * 0.012 * free - run * 0.16 + tac * 0.92 + this.air * 0.05 * free - (1 - this.raise) * 0.7,
      this.swayX * 0.014 * free + run * 0.62 - tac * 0.3 + Math.sin(ph) * run * 0.05,
      this.swayX * 0.012 * free + run * 0.14 + this.slide * free * 0.32 + Math.sin(ph) * amp * 0.018,
    );
    this.model.magazine.position.set(0, 0, 0);
    this.model.leftHand.position.set(0, 0, 0);
    this.model.leftHand.rotation.set(0, 0, 0);
    if (reload >= 0) this.poseReload(reload);
    this.model.slide.position.z = this.cycle * 0.03;

    // Testé avant décompte : le flash dure au moins une image.
    this.flash.visible = this.flashTime > 0;
    this.flashTime -= dt;
    this.dot.visible = w.ads > 0.8;

    // La lumière principale garde la direction du soleil, vue depuis la caméra.
    const c = Math.cos(cam.yaw);
    const n = Math.sin(cam.yaw);
    this.key.position.set(this.sun.x * c - this.sun.z * n, this.sun.y, this.sun.x * n + this.sun.z * c);
  }

  /** Rechargement en trois temps : bascule, échange du chargeur, retour. */
  private poseReload(t: number) {
    const tilt = smooth(clamp(t / 0.16, 0, 1)) * smooth(clamp((1 - t) / 0.18, 0, 1));
    this.rig.rotation.z -= tilt * 0.5;
    this.rig.rotation.x += tilt * 0.26;
    this.rig.rotation.y += tilt * 0.16;
    this.rig.position.y += tilt * 0.02;
    const out = smooth(clamp((t - 0.16) / 0.2, 0, 1));
    const back = smooth(clamp((t - 0.46) / 0.24, 0, 1));
    const drop = out * (1 - back);
    this.model.magazine.position.set(-0.03 * drop, -0.3 * drop, 0.02 * drop);
    // La main suit le chargeur, puis revient au garde-main.
    const reach = smooth(clamp((t - 0.04) / 0.14, 0, 1)) * (1 - smooth(clamp((t - 0.74) / 0.14, 0, 1)));
    this.model.leftHand.position.set(-0.01 * reach - 0.03 * drop, -0.13 * reach - 0.26 * drop, 0.11 * reach);
    if (t > 0.68 && t < 0.76) this.rig.position.y += 0.008;
  }

  /** Position de la bouche du canon dans le monde, pour le départ des traçantes. */
  muzzleWorld(cam: THREE.Camera, out: THREE.Vector3) {
    this.rig.updateMatrixWorld();
    out.copy(this.model.muzzle).applyMatrix4(this.model.root.matrixWorld);
    return out.applyMatrix4(cam.matrixWorld);
  }

  dispose() {
    this.model.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}

function flashTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64, 64);
  for (let i = 0; i < 7; i++) {
    g.rotate((Math.PI * 2) / 7);
    const l = 34 + (i % 3) * 13;
    const grad = g.createLinearGradient(0, 0, l, 0);
    grad.addColorStop(0, 'rgba(255,225,160,.9)');
    grad.addColorStop(1, 'rgba(255,110,20,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, -8);
    g.quadraticCurveTo(l * 0.5, -5, l, 0);
    g.quadraticCurveTo(l * 0.5, 5, 0, 8);
    g.fill();
  }
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 26);
  core.addColorStop(0, 'rgba(255,250,230,1)');
  core.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = core;
  g.fillRect(-30, -30, 60, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
