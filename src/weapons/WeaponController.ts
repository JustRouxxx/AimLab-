import type { WeaponStats } from './catalog';

export interface WeaponInput {
  fire: boolean;
  firePressed: boolean;
  ads: boolean;
  reload: boolean;
  sprinting: boolean;
}

/** Logique de l'arme : cadence, chargeur, visée, délais. Sans aucun visuel. */
export class WeaponController {
  ammo: number;
  ads = 0;
  /** Progression du rechargement (0..1), -1 hors rechargement. */
  reloading = -1;
  private cooldown = 0;
  private sprintOut = 0;
  private queued = false;

  constructor(
    readonly stats: WeaponStats,
    private infinite: () => boolean,
  ) {
    this.ammo = stats.magazine;
  }

  /** Vrai si l'arme veut tirer : le moteur de déplacement interrompt alors le sprint. */
  wantsFire(i: Pick<WeaponInput, 'fire' | 'firePressed'>) {
    return i.fire || i.firePressed || this.queued;
  }

  /** Renvoie le nombre de balles parties pendant cette image. */
  update(dt: number, i: WeaponInput): number {
    const s = this.stats;
    if (i.sprinting) this.sprintOut = s.sprintToFire;
    else this.sprintOut = Math.max(0, this.sprintOut - dt);

    const aim = i.ads && this.reloading < 0 && !i.sprinting;
    this.ads = Math.max(0, Math.min(1, this.ads + (aim ? dt : -dt * 1.15) / s.adsTime));

    if (this.infinite()) this.ammo = s.magazine;
    if (this.reloading >= 0) {
      this.reloading += dt / s.reload;
      if (this.reloading >= 1) {
        this.reloading = -1;
        this.ammo = s.magazine;
      }
    } else if (this.ammo < s.magazine && (i.reload || this.ammo === 0)) {
      this.reloading = 0;
      this.queued = false;
    }

    // Un appui pendant le délai de sortie de sprint n'est jamais perdu.
    if (i.firePressed && this.reloading < 0) this.queued = true;
    // Le temps écoulé n'est reporté que pendant une rafale : un clic isolé
    // ne tire jamais deux balles, même si une image a duré longtemps.
    this.cooldown = this.cooldown > 0 ? this.cooldown - dt : 0;
    let shots = 0;
    const interval = 60 / s.rpm;
    while (this.cooldown <= 0 && this.sprintOut <= 0 && this.reloading < 0 && this.ammo > 0 && (this.queued || (s.auto && i.fire))) {
      this.cooldown += interval;
      this.queued = false;
      this.ammo--;
      shots++;
    }
    if (this.cooldown < 0) this.cooldown = 0;
    return shots;
  }
}
