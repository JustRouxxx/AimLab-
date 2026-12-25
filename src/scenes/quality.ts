import type { GraphicsSettings, Quality } from '@/settings/schema';

export interface RenderProfile {
  quality: Quality;
  pixelRatio: number;
  antialias: boolean;
  shadow: number;
  particles: boolean;
}

export function renderProfile(g: GraphicsSettings, dpr = window.devicePixelRatio): RenderProfile {
  const base: Record<Quality, Omit<RenderProfile, 'quality'>> = {
    low: { pixelRatio: Math.min(dpr, 1) * 0.8, antialias: false, shadow: 0, particles: true },
    medium: { pixelRatio: Math.min(dpr, 1), antialias: true, shadow: 1024, particles: true },
    high: { pixelRatio: Math.min(dpr, 1.5), antialias: true, shadow: 2048, particles: true },
    ultra: { pixelRatio: Math.min(dpr, 2), antialias: true, shadow: 4096, particles: true },
  };
  const p = { quality: g.quality, ...base[g.quality] };
  return g.performanceMode ? { ...p, pixelRatio: p.pixelRatio * 0.75, shadow: 0, particles: false, antialias: false } : p;
}

/**
 * Résolution adaptative : descend par paliers quand la fluidité chute, puis
 * tente de remonter. Un palier qui a échoué n'est plus retenté : pas de yoyo.
 */
export class AdaptiveResolution {
  scale = 1;
  private time = 0;
  private frames = 0;
  private good = 0;
  private ceiling = 1;

  /** Renvoie vrai si l'échelle a changé. */
  sample(dt: number): boolean {
    this.time += dt;
    this.frames++;
    if (this.time < 1) return false;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    if (fps < 54 && this.scale > 0.5) {
      this.ceiling = Math.min(this.ceiling, this.scale - 0.1);
      this.scale = Math.max(0.5, this.scale - (fps < 40 ? 0.2 : 0.1));
      this.good = 0;
      return true;
    }
    this.good = fps > 58 ? this.good + 1 : 0;
    if (this.good >= 5 && this.scale + 0.1 <= this.ceiling + 1e-6) {
      this.scale += 0.1;
      this.good = 0;
      return true;
    }
    return false;
  }
}
