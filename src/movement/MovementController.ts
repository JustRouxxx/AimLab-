import { approach, clamp } from '@/utils/math';
import type { Box, CollisionWorld } from './CollisionWorld';
import { BODY, type MovementTuning } from './config';

export type MoveState = 'idle' | 'walk' | 'run' | 'sprint' | 'tacsprint' | 'crouch' | 'slide' | 'air';

/** Intentions du joueur pour un pas de simulation. Indépendant du périphérique. */
export interface MoveInput {
  x: number; // droite +
  y: number; // avant +
  yaw: number; // radians
  sprint: boolean;
  tacSprint: boolean;
  walk: boolean;
  crouch: boolean;
  /** Front montant : vrai une seule fois par appui. */
  crouchPressed: boolean;
  jumpPressed: boolean;
  ads: boolean;
  /** Tirer ou recharger interrompt le sprint. */
  busy: boolean;
  /** Multiplicateur de mobilité de l'arme. */
  mobility: number;
}

export interface MoveEvents {
  jumped: boolean;
  /** Vitesse d'impact (m/s) à l'atterrissage, 0 sinon. */
  landed: number;
  stepped: boolean;
  slideStarted: boolean;
  slideCanceled: boolean;
}

export const FIXED_DT = 1 / 120;

/**
 * Moteur de déplacement. Ne connaît ni la caméra, ni l'arme, ni Three.js.
 * Simulé à pas fixe (120 Hz) et interpolé à l'affichage : la physique est
 * identique quelle que soit la fréquence d'images.
 */
export class MovementController {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  state: MoveState = 'idle';
  grounded = true;
  height: number = BODY.standHeight;
  /** Distance au sol cumulée : sert de phase au balancement de la caméra. */
  stride = 0;
  tacStamina = 1;
  readonly events: MoveEvents = { jumped: false, landed: 0, stepped: false, slideStarted: false, slideCanceled: false };

  private px = 0;
  private py = 0;
  private pz = 0;
  private pHeight: number = BODY.standHeight;
  private acc = 0;
  private slideTime = 0;
  private slideCooldown = 0;
  private slideX = 0;
  private slideZ = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private crouchBuffer = false;
  private fatigue = 0;
  private lastFoot = 0;

  constructor(
    public world: CollisionWorld,
    public tuning: MovementTuning,
  ) {}

  teleport(x: number, y: number, z: number) {
    this.x = this.px = x;
    this.y = this.py = y;
    this.z = this.pz = z;
    this.vx = this.vy = this.vz = 0;
    this.height = this.pHeight = BODY.standHeight;
    this.state = 'idle';
    this.grounded = true;
    this.slideTime = this.acc = this.fatigue = 0;
    this.tacStamina = 1;
  }

  /** Avance la simulation de `dt` secondes réelles. */
  update(dt: number, input: MoveInput) {
    const e = this.events;
    e.jumped = e.stepped = e.slideStarted = e.slideCanceled = false;
    e.landed = 0;
    if (input.jumpPressed) this.jumpBuffer = 0.1;
    if (input.crouchPressed) this.crouchBuffer = true;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= FIXED_DT) {
      this.acc -= FIXED_DT;
      this.step(FIXED_DT, input);
      this.crouchBuffer = false;
    }
  }

  /** Position interpolée pour l'affichage. */
  view(out: { x: number; y: number; z: number; eye: number }) {
    const a = this.acc / FIXED_DT;
    out.x = this.px + (this.x - this.px) * a;
    out.y = this.py + (this.y - this.py) * a;
    out.z = this.pz + (this.z - this.pz) * a;
    out.eye = this.pHeight + (this.height - this.pHeight) * a - BODY.eyeFromTop;
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }

  get sprinting() {
    return this.state === 'sprint' || this.state === 'tacsprint';
  }

  private step(dt: number, input: MoveInput) {
    const t = this.tuning;
    this.px = this.x;
    this.py = this.y;
    this.pz = this.z;
    this.pHeight = this.height;
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    this.fatigue = Math.max(0, this.fatigue - dt * 1.4);
    this.coyote = this.grounded ? 0.08 : Math.max(0, this.coyote - dt);

    // --- Direction souhaitée, dans le repère du monde.
    const mag = Math.min(1, Math.hypot(input.x, input.y));
    const fx = -Math.sin(input.yaw);
    const fz = -Math.cos(input.yaw);
    let wx = fx * input.y - fz * input.x;
    let wz = fz * input.y + fx * input.x;
    const wl = Math.hypot(wx, wz);
    if (wl > 1e-4) {
      wx /= wl;
      wz /= wl;
    }

    const forward = mag > 0.01 && input.y / Math.max(mag, 1e-4) > 0.55 && mag > 0.6;
    const canSprint = forward && !input.ads && !input.busy;
    const wantsSprint = canSprint && (input.sprint || input.tacSprint);

    // --- Glissade : accroupi pendant un sprint. Un saut ou un second appui l'annule.
    if (this.state === 'slide') {
      this.slideTime += dt;
      const cancel = this.slideTime > 0.14 && (this.jumpBuffer > 0 || this.crouchBuffer);
      if (cancel) {
        if (this.jumpBuffer > 0) this.jumpBuffer = 0;
        this.events.slideCanceled = true;
      }
      if (cancel || this.slideTime > t.slideDuration || !this.grounded) {
        this.slideTime = 0;
        this.slideCooldown = 0.3;
        this.state = 'run';
      }
    } else if (this.crouchBuffer && this.sprinting && this.grounded && this.slideCooldown === 0) {
      this.state = 'slide';
      this.slideTime = 0;
      const s = Math.max(this.speed, 0.1);
      this.slideX = this.vx / s;
      this.slideZ = this.vz / s;
      this.events.slideStarted = true;
    }
    const sliding = this.state === 'slide';

    // --- Hauteur du corps. On ne se relève que s'il y a la place.
    const wantLow = sliding || (input.crouch && !(wantsSprint && this.slideCooldown > 0));
    let goal: number = wantLow ? BODY.crouchHeight : BODY.standHeight;
    const stuck = goal > this.height && this.blockedAt(this.x, this.y, this.z, goal);
    if (stuck) goal = this.height;
    this.height = approach(this.height, goal, (BODY.standHeight - BODY.crouchHeight) * (dt / 0.16));
    // Se relever ne retarde pas le sprint : c'est ce qui rend la glissade annulée si vive.
    const low = !sliding && (wantLow || stuck);

    // --- Allure et vitesse visée.
    const tac = wantsSprint && !low && input.tacSprint && this.tacStamina > 0;
    const sprint = wantsSprint && !low;
    this.tacStamina = tac && this.grounded
      ? Math.max(0, this.tacStamina - dt / t.tacDuration)
      : Math.min(1, this.tacStamina + dt / 4);

    let target = t.runSpeed;
    if (low) target = t.runSpeed * 0.5;
    else if (tac) target = t.sprintSpeed * 1.14;
    else if (sprint) target = t.sprintSpeed;
    else if (input.walk) target = t.runSpeed * 0.5;
    if (input.ads) target *= 0.72;
    // Reculer et se déplacer de côté est un peu plus lent, comme dans un FPS militaire.
    if (mag > 0.01) {
      const back = Math.max(0, -input.y / mag);
      const side = Math.abs(input.x / mag);
      target *= 1 - 0.18 * back - 0.08 * side * (1 - back);
    }
    target *= input.mobility * mag;

    if (sliding) {
      const k = this.slideTime / t.slideDuration;
      const s = t.sprintSpeed * (1.28 - 0.62 * k * k);
      this.vx = this.slideX * s + wx * 0.8 * mag;
      this.vz = this.slideZ * s + wz * 0.8 * mag;
    } else {
      const gx = wx * target;
      const gz = wz * target;
      const dx = gx - this.vx;
      const dz = gz - this.vz;
      const d = Math.hypot(dx, dz);
      if (d > 1e-6) {
        let rate = mag > 0.01 && target >= this.speed - 0.05 ? t.acceleration : t.deceleration;
        // En l'air : l'élan est conservé, la trajectoire reste corrigeable.
        if (!this.grounded) rate = mag > 0.01 ? t.acceleration * t.airControl : 1.5;
        const k = Math.min(1, (rate * dt) / d);
        this.vx += dx * k;
        this.vz += dz * k;
      }
    }

    // --- Saut (avec mémoire d'appui et tolérance de bord).
    if (this.jumpBuffer > 0 && this.coyote > 0 && !sliding && !this.blockedAt(this.x, this.y + 0.1, this.z, BODY.standHeight)) {
      this.vy = Math.sqrt(2 * t.gravity * t.jumpHeight) * (1 - 0.22 * this.fatigue);
      this.fatigue = Math.min(1, this.fatigue + 0.7);
      this.grounded = false;
      this.coyote = this.jumpBuffer = 0;
      this.events.jumped = true;
    }

    this.moveHorizontal(dt);
    this.moveVertical(dt);

    // --- État affiché et foulée.
    if (!sliding || !this.grounded) {
      const s = this.speed;
      this.state = !this.grounded ? 'air'
        : low ? 'crouch'
        : tac ? 'tacsprint'
        : sprint ? 'sprint'
        : s < 0.15 ? 'idle'
        : s < t.runSpeed * 0.6 ? 'walk'
        : 'run';
    }
    if (this.grounded && !sliding) {
      this.stride += this.speed * dt;
      const foot = Math.floor(this.stride / this.strideLength);
      if (foot !== this.lastFoot && this.speed > 1) this.events.stepped = true;
      this.lastFoot = foot;
    }
  }

  /** Longueur d'un pas : elle s'allonge avec la vitesse. */
  readonly strideLength = 1.9;

  private moveHorizontal(dt: number) {
    let nx = this.x + this.vx * dt;
    let nz = this.z + this.vz * dt;
    const r = BODY.radius;
    // Quelques passes suffisent pour glisser proprement dans les angles.
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      this.world.near(nx, nz, r, (b) => {
        if (!b.solid || !this.blocksSide(b)) return;
        const p = pushOut(b, nx, nz, r);
        if (!p) return;
        nx += p.x * p.depth;
        nz += p.z * p.depth;
        const into = this.vx * p.x + this.vz * p.z;
        if (into < 0) {
          this.vx -= into * p.x;
          this.vz -= into * p.z;
        }
        moved = true;
      });
      if (!moved) break;
    }
    this.x = nx;
    this.z = nz;
  }

  private blocksSide(b: Box) {
    const top = b.cy + b.hy;
    const bottom = b.cy - b.hy;
    const step = this.grounded ? BODY.stepHeight : 0.05;
    if (top <= this.y + step) {
      // Marche franchissable, sauf si le plafond empêche d'y tenir.
      return top > this.y + 0.02 && this.noHeadroomOn(b, top);
    }
    return bottom < this.y + this.height;
  }

  /** `near` n'est pas réentrant : parcours direct, seulement au contact d'une marche. */
  private noHeadroomOn(step: Box, top: number) {
    let hit = false;
    for (const b of this.world.boxes) {
      if (b !== step && b.solid && b.cy - b.hy < top + this.height && b.cy + b.hy > top + BODY.stepHeight) {
        if (pushOut(b, this.x, this.z, BODY.radius * 0.5)) hit = true;
      }
    }
    return hit;
  }

  private moveVertical(dt: number) {
    const wasGrounded = this.grounded;
    if (!this.grounded) this.vy -= this.tuning.gravity * dt;
    let ny = this.y + (this.grounded ? 0 : this.vy * dt);
    let ground = this.world.floorY;
    let ceiling = Infinity;
    const reach = this.y + (wasGrounded ? BODY.stepHeight : 0.05);
    this.world.near(this.x, this.z, BODY.radius, (b) => {
      if (!b.solid || !pushOut(b, this.x, this.z, BODY.radius * 0.85)) return;
      const top = b.cy + b.hy;
      const bottom = b.cy - b.hy;
      if (top <= reach + 1e-4) ground = Math.max(ground, top);
      else if (bottom >= this.y + this.height - 0.05) ceiling = Math.min(ceiling, bottom);
    });

    if (this.vy > 0 && ny + this.height > ceiling) {
      ny = Math.min(this.y, ceiling - this.height);
      this.vy = 0;
    }
    if (wasGrounded) {
      // Descend les marches en restant collé au sol ; sinon c'est une chute.
      if (ground >= this.y - BODY.stepHeight) ny = ground;
      else {
        this.grounded = false;
        this.vy = 0;
      }
    } else if (this.vy <= 0 && ny <= ground) {
      this.events.landed = Math.max(this.events.landed, -this.vy);
      ny = ground;
      this.vy = 0;
      this.grounded = true;
    }
    this.y = ny;
  }

  private blockedAt(x: number, y: number, z: number, height: number) {
    let hit = false;
    this.world.near(x, z, BODY.radius, (b) => {
      if (hit || !b.solid) return;
      const top = b.cy + b.hy;
      const bottom = b.cy - b.hy;
      if (bottom < y + height && top > y + BODY.stepHeight && pushOut(b, x, z, BODY.radius * 0.9)) hit = true;
    });
    return hit;
  }
}

/** Sépare un disque d'une boîte vue de dessus. Null s'ils ne se touchent pas. */
function pushOut(b: Box, x: number, z: number, r: number) {
  const wx = x - b.cx;
  const wz = z - b.cz;
  const lx = b.cos * wx - b.sin * wz;
  const lz = b.sin * wx + b.cos * wz;
  const qx = clamp(lx, -b.hx, b.hx);
  const qz = clamp(lz, -b.hz, b.hz);
  let nx = lx - qx;
  let nz = lz - qz;
  const d = Math.hypot(nx, nz);
  let depth: number;
  if (d > 1e-7) {
    if (d >= r) return null;
    nx /= d;
    nz /= d;
    depth = r - d;
  } else {
    // Centre dans la boîte : sortie par la face la plus proche.
    const ox = b.hx - Math.abs(lx);
    const oz = b.hz - Math.abs(lz);
    nx = ox < oz ? Math.sign(lx) || 1 : 0;
    nz = ox < oz ? 0 : Math.sign(lz) || 1;
    depth = Math.min(ox, oz) + r;
  }
  return { x: b.cos * nx + b.sin * nz, z: -b.sin * nx + b.cos * nz, depth };
}
