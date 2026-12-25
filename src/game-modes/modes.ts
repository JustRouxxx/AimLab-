import type { GameMode, Hit, ModeContext } from './types';
import { killPoints, MISS_PENALTY, reactionPoints, trackingPoints } from './scoring';

/** Maintient `count` cibles à l'écran et gère leur expiration. */
function keepSpawned(ctx: ModeContext) {
  for (const t of ctx.targets.active) {
    if (ctx.config.lifetime > 0 && t.age > ctx.config.lifetime) {
      ctx.targets.remove(t);
      ctx.tracker.expired++;
      ctx.tracker.combo = 0;
    }
  }
  while (ctx.targets.active.size < ctx.config.count) if (!ctx.targets.spawn()) break;
}

/** Applique un impact. Renvoie vrai si la cible est éliminée. */
function damage(ctx: ModeContext, hit: Hit) {
  const t = hit.target;
  t.hurt(hit.head && ctx.config.health > 1 ? 2 : 1);
  if (t.health > 0) return false;
  ctx.tracker.kills++;
  ctx.targets.remove(t, true);
  return true;
}

/** FLICK SHOTS — une cible, un tir. La vitesse d'acquisition fait le score. */
export class FlickMode implements GameMode {
  start(ctx: ModeContext) {
    keepSpawned(ctx);
  }
  update(ctx: ModeContext) {
    keepSpawned(ctx);
  }
  shot(ctx: ModeContext, hit: Hit | null) {
    if (!hit) return ctx.tracker.add(-MISS_PENALTY);
    const { age } = hit.target;
    if (damage(ctx, hit)) {
      ctx.tracker.reaction(age);
      ctx.tracker.add(killPoints(age, ctx.config.lifetime || 1.5, hit.offset));
      keepSpawned(ctx);
    }
  }
}

/** MICRO ADJUSTMENTS — le centrage compte double, l'erreur coûte cher. */
export class MicroMode implements GameMode {
  start(ctx: ModeContext) {
    keepSpawned(ctx);
  }
  update(ctx: ModeContext) {
    keepSpawned(ctx);
  }
  shot(ctx: ModeContext, hit: Hit | null) {
    if (!hit) return ctx.tracker.add(-MISS_PENALTY * 2);
    const { age } = hit.target;
    if (damage(ctx, hit)) {
      ctx.tracker.reaction(age);
      ctx.tracker.add(killPoints(age, ctx.config.lifetime || 2, hit.offset) + Math.round(50 * (1 - hit.offset)));
      keepSpawned(ctx);
    }
  }
}

/** TARGET SWITCHING — on mesure le temps de transfert entre deux éliminations. */
export class SwitchingMode implements GameMode {
  private lastKill = 0;
  start(ctx: ModeContext) {
    this.lastKill = ctx.time;
    keepSpawned(ctx);
  }
  update(ctx: ModeContext) {
    // Une vague complète réapparaît seulement quand toutes les cibles sont tombées.
    if (ctx.targets.active.size === 0) {
      ctx.tracker.add(150);
      ctx.notify('VAGUE NETTOYÉE  +150');
      this.lastKill = ctx.time;
      keepSpawned(ctx);
    }
  }
  shot(ctx: ModeContext, hit: Hit | null) {
    if (!hit) return ctx.tracker.add(-MISS_PENALTY / 2.5);
    ctx.tracker.add(10);
    if (damage(ctx, hit)) {
      const transfer = ctx.time - this.lastKill;
      this.lastKill = ctx.time;
      ctx.tracker.reaction(transfer);
      ctx.tracker.add(killPoints(transfer, 1.4, hit.offset));
    }
  }
}

/** REACTION TIME — attendre, puis tirer. Un tir anticipé est une faute. */
export class ReactionMode implements GameMode {
  private wait = 0;
  private arm(ctx: ModeContext) {
    this.wait = 0.9 + ctx.rng() * 2.2;
  }
  start(ctx: ModeContext) {
    this.arm(ctx);
  }
  update(ctx: ModeContext, dt: number) {
    if (ctx.targets.active.size) {
      for (const t of ctx.targets.active)
        if (t.age > ctx.config.lifetime) {
          ctx.targets.remove(t);
          ctx.tracker.expired++;
          this.arm(ctx);
        }
      return;
    }
    this.wait -= dt;
    if (this.wait <= 0) ctx.targets.spawn();
  }
  shot(ctx: ModeContext, hit: Hit | null) {
    if (!ctx.targets.active.size) {
      ctx.tracker.early++;
      ctx.tracker.add(-200);
      ctx.notify('TROP TÔT  −200');
      this.arm(ctx);
      return;
    }
    if (!hit) return ctx.tracker.add(-MISS_PENALTY);
    const ms = hit.target.age * 1000;
    damage(ctx, hit);
    ctx.tracker.reaction(ms / 1000);
    ctx.tracker.add(reactionPoints(ms));
    ctx.notify(`${Math.round(ms)} MS`);
    this.arm(ctx);
  }
}

/** TRACKING — garder le viseur sur la cible. Le multiplicateur monte sans coupure. */
export class TrackingMode implements GameMode {
  protected streak = 0;
  start(ctx: ModeContext) {
    keepSpawned(ctx);
  }
  update(ctx: ModeContext, dt: number, aimed: Hit | null) {
    keepSpawned(ctx);
    ctx.tracker.track(dt, !!aimed);
    this.streak = aimed ? this.streak + dt : 0;
    if (aimed) ctx.tracker.add(trackingPoints(dt, this.streak) * (aimed.head ? 1.25 : 1));
  }
  shot(_ctx: ModeContext, _hit: Hit | null) {
    // Tirer est libre : seul le temps passé sur la cible rapporte.
  }
}

/** MOVEMENT TRACKING — la trajectoire change ; les tirs au but ajoutent un bonus. */
export class MovementTrackingMode extends TrackingMode {
  private swap = 0;
  override update(ctx: ModeContext, dt: number, aimed: Hit | null) {
    super.update(ctx, dt, aimed);
    this.swap += dt;
    if (this.swap > 5) {
      this.swap = 0;
      const kinds = ['erratic', 'wave', 'strafe', 'orbit'] as const;
      for (const t of ctx.targets.active) t.trajectory = kinds[Math.floor(ctx.rng() * kinds.length)];
    }
  }
  override shot(ctx: ModeContext, hit: Hit | null) {
    if (hit) ctx.tracker.add(hit.head ? 8 : 4);
  }
}

/** CUSTOM — suivi si les cibles sont indestructibles, sinon élimination. */
export class CustomMode implements GameMode {
  private inner: GameMode = new FlickMode();
  start(ctx: ModeContext) {
    this.inner = ctx.config.health === 0 ? new TrackingMode() : new FlickMode();
    this.inner.start(ctx);
  }
  update(ctx: ModeContext, dt: number, aimed: Hit | null) {
    this.inner.update(ctx, dt, aimed);
  }
  shot(ctx: ModeContext, hit: Hit | null) {
    this.inner.shot(ctx, hit);
  }
}
