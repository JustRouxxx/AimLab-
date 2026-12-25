import type { AudioSettings } from '@/settings/schema';
import type { WeaponStats } from '@/weapons/catalog';

/** Sons entièrement synthétisés : aucun fichier, aucune ressource tierce. */
class Audio {
  private ctx: AudioContext | null = null;
  private out!: DynamicsCompressorNode;
  private noise!: AudioBuffer;
  levels: AudioSettings = { master: 0.6, weapon: 0.6, hits: 0.8, steps: 0.4 };

  /** À appeler depuis un geste de l'utilisateur (exigence des navigateurs). */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this.out = this.ctx.createDynamicsCompressor();
      this.out.threshold.value = -14;
      this.out.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume().catch(() => undefined);
  }

  private burst(type: BiquadFilterType, freq: number, q: number, gain: number, length: number, delay = 0) {
    const c = this.ctx;
    if (!c || gain <= 0.0005) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0006, t + length);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.7, length + 0.02);
  }

  private tone(from: number, to: number, gain: number, length: number, type: OscillatorType = 'sine', delay = 0) {
    const c = this.ctx;
    if (!c || gain <= 0.0005) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0006, t + length);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + length + 0.02);
  }

  shot(s: WeaponStats['sound']) {
    const v = this.levels.master * this.levels.weapon;
    this.burst('highpass', s.crack, 0.4, 0.42 * v, 0.045);
    this.burst('lowpass', s.crack * 0.55, 0.7, 0.75 * v, s.length);
    this.tone(s.body, 42, 0.95 * v, s.length * 0.75);
    this.burst('bandpass', 700, 0.6, 0.12 * v, s.length * 2.6, 0.02);
  }

  hit(head: boolean) {
    const v = this.levels.master * this.levels.hits;
    this.tone(head ? 2300 : 1500, head ? 1900 : 1150, 0.26 * v, 0.055, 'triangle');
    this.burst('highpass', 5200, 0.5, 0.16 * v, 0.03);
  }

  kill() {
    const v = this.levels.master * this.levels.hits;
    this.tone(980, 940, 0.24 * v, 0.09, 'triangle');
    this.tone(1470, 1440, 0.2 * v, 0.13, 'triangle', 0.045);
  }

  step(strength: number) {
    const v = this.levels.master * this.levels.steps * strength;
    this.burst('lowpass', 420 + Math.random() * 160, 0.8, 0.55 * v, 0.075);
    this.burst('bandpass', 2400, 0.7, 0.07 * v, 0.05, 0.012);
  }

  slide() {
    this.burst('bandpass', 900, 0.5, 0.34 * this.levels.master * this.levels.steps, 0.5);
  }

  click(high = false) {
    this.tone(high ? 1250 : 820, high ? 1250 : 820, 0.11 * this.levels.master, 0.035, 'square');
  }

  reload() {
    const v = this.levels.master * this.levels.weapon;
    for (const [d, f] of [[0.2, 1500], [0.95, 1150], [1.25, 2100]]) this.burst('bandpass', f, 3, 0.4 * v, 0.05, d);
  }
}

export const audio = new Audio();
