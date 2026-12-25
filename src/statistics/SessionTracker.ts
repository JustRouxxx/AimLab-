import type { Hit } from '@/game-modes/types';

/** Accumule les faits bruts d'une session. Aucun chiffre n'est estimé. */
export class SessionTracker {
  score = 0;
  shots = 0;
  hits = 0;
  heads = 0;
  kills = 0;
  expired = 0;
  early = 0;
  combo = 0;
  bestCombo = 0;
  onTarget = 0;
  trackable = 0;
  readonly reactions: number[] = [];
  /** Score cumulé, un point par seconde. */
  readonly timeline: number[] = [];

  shot(hit: Hit | null) {
    this.shots++;
    if (hit) {
      this.hits++;
      if (hit.head) this.heads++;
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
    } else this.combo = 0;
  }

  add(points: number) {
    this.score = Math.max(0, this.score + points);
  }

  reaction(seconds: number) {
    this.reactions.push(seconds * 1000);
  }

  track(dt: number, on: boolean) {
    this.trackable += dt;
    if (on) this.onTarget += dt;
  }

  sample(time: number) {
    while (this.timeline.length < Math.floor(time)) this.timeline.push(Math.round(this.score));
  }
}
