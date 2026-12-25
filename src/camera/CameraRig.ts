import { clamp, damp, DEG, Spring } from '@/utils/math';
import type { MovementController } from '@/movement/MovementController';

export interface CameraSettings {
  fov: number; // horizontal, référence 16:9
  sprintFov: number; // degrés ajoutés pendant le sprint
  cameraBob: number; // 0..1 : balancement en translation
  headBob: number; // 0..1 : balancement en roulis
  tilt: number; // 0..1 : inclinaison latérale
  landing: number; // 0..1 : flexion au saut et à l'atterrissage
}

const PITCH_LIMIT = 89 * DEG;

/** FOV horizontal 16:9 → FOV vertical (celui qu'attend Three.js). */
export const verticalFov = (h: number) => (2 * Math.atan(Math.tan((h * DEG) / 2) * (9 / 16))) / DEG;

/**
 * Caméra à la première personne.
 *
 * Règle d'or : les effets ne modifient JAMAIS la direction visée. Ils ne font
 * que déplacer l'œil de quelques millimètres et tourner l'image autour de l'axe
 * de visée (roulis). Le centre de l'écran vise donc toujours exactement là où
 * la souris l'a placé. Seul le recul de l'arme, réglable, déplace la visée.
 */
export class CameraRig {
  yaw = 0;
  pitch = 0;
  x = 0;
  y = 0;
  z = 0;
  roll = 0;
  fov = 60;
  /** Phase de marche et intensité, partagées avec l'arme. */
  bobPhase = 0;
  bobAmount = 0;

  private recoilPitch = new Spring(14);
  private recoilYaw = new Spring(14);
  private dip = new Spring(15);
  private tilt = 0;
  private slide = 0;
  private stepY = 0;
  private lastY: number | null = null;
  private sprintMix = 0;
  private readonly v = { x: 0, y: 0, z: 0, eye: 0 };

  constructor(public settings: CameraSettings) {}

  look(dYaw: number, dPitch: number) {
    this.yaw += dYaw;
    this.pitch = clamp(this.pitch + dPitch, -PITCH_LIMIT, PITCH_LIMIT);
  }

  setLook(yaw: number, pitch: number) {
    this.yaw = yaw;
    this.pitch = clamp(pitch, -PITCH_LIMIT, PITCH_LIMIT);
    this.recoilPitch.reset();
    this.recoilYaw.reset();
    this.lastY = null;
    this.stepY = 0;
  }

  recoil(pitch: number, yaw: number) {
    this.recoilPitch.kick(pitch * DEG * 14 * Math.E);
    this.recoilYaw.kick(yaw * DEG * 14 * Math.E);
  }

  get aimYaw() {
    return this.yaw + this.recoilYaw.x;
  }
  get aimPitch() {
    return clamp(this.pitch + this.recoilPitch.x, -PITCH_LIMIT, PITCH_LIMIT);
  }

  /** `ads` va de 0 (hanche) à 1 (visée) ; `zoom` est le grossissement de l'optique. */
  update(dt: number, m: MovementController, ads: number, zoom: number) {
    const s = this.settings;
    m.view(this.v);
    const v = this.v;

    // Marches d'escalier : le corps monte d'un coup, l'œil rattrape en douceur.
    if (this.lastY !== null && m.grounded) {
      const jump = v.y - this.lastY;
      if (Math.abs(jump) > 0.03 && Math.abs(jump) < 0.5) this.stepY -= jump;
    }
    this.lastY = v.y;
    this.stepY = damp(this.stepY, 0, 14, dt);

    if (m.events.jumped) this.dip.kick(-0.55);
    if (m.events.landed > 0) this.dip.kick(-clamp(m.events.landed * 0.28, 0.4, 2.6));
    this.dip.update(0, dt);
    this.recoilPitch.update(0, dt);
    this.recoilYaw.update(0, dt);

    // Balancement : phase liée à la distance parcourue, donc jamais désynchronisé des pas.
    const steady = 1 - 0.92 * ads;
    const onFoot = m.grounded && m.state !== 'slide' ? clamp(m.speed / 7, 0, 1.15) : 0;
    this.bobAmount = damp(this.bobAmount, onFoot, 11, dt);
    this.bobPhase = (m.stride / m.strideLength) * Math.PI;
    const side = Math.sin(this.bobPhase);
    const up = Math.abs(Math.cos(this.bobPhase)) - 0.6;
    const bob = this.bobAmount * steady * s.cameraBob;

    const rx = Math.cos(this.aimYaw);
    const rz = -Math.sin(this.aimYaw);
    const lateral = (m.vx * rx + m.vz * rz) / 7;
    this.tilt = damp(this.tilt, clamp(lateral, -1, 1), 9, dt);
    this.slide = damp(this.slide, m.state === 'slide' ? 1 : 0, 12, dt);
    this.sprintMix = damp(this.sprintMix, m.sprinting ? (m.state === 'tacsprint' ? 1.25 : 1) : m.state === 'slide' ? 1.2 : 0, 8, dt);

    this.x = v.x + rx * side * 0.032 * bob;
    this.z = v.z + rz * side * 0.032 * bob;
    this.y = v.y + v.eye + this.stepY + up * 0.05 * bob + this.dip.x * s.landing * steady;
    this.roll =
      (-this.tilt * 1.5 * s.tilt + side * 0.55 * this.bobAmount * s.headBob + this.slide * 3.2 * s.tilt) * DEG * steady;

    const hip = verticalFov(clamp(s.fov + s.sprintFov * this.sprintMix, 50, 140));
    const aimed = (2 * Math.atan(Math.tan((verticalFov(s.fov) * DEG) / 2) / zoom)) / DEG;
    this.fov = hip + (aimed - hip) * ads;
  }

  /** Direction exacte du centre de l'écran. */
  direction(out: { x: number; y: number; z: number }) {
    const c = Math.cos(this.aimPitch);
    out.x = -Math.sin(this.aimYaw) * c;
    out.y = Math.sin(this.aimPitch);
    out.z = -Math.cos(this.aimYaw) * c;
    return out;
  }
}
