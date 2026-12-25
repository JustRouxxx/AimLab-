import type { Quality } from '@/settings/schema';
import { getEnvironment } from './catalog';
import { EnvBuilder, type BuildQuality } from './EnvBuilder';
import type { BuiltEnvironment } from './types';

const BUILD: Record<Quality, BuildQuality> = {
  low: { textureSize: 128, normals: false, aoRays: 6, cell: 2, anisotropy: 1 },
  medium: { textureSize: 256, normals: true, aoRays: 10, cell: 1.1, anisotropy: 4 },
  high: { textureSize: 512, normals: true, aoRays: 14, cell: 0.8, anisotropy: 8 },
  ultra: { textureSize: 512, normals: true, aoRays: 24, cell: 0.55, anisotropy: 16 },
};

/** Charge un décor à la demande, puis le construit sans figer l'interface. */
export async function loadEnvironment(id: string, quality: Quality, progress: (p: number) => void): Promise<BuiltEnvironment> {
  const mod = await getEnvironment(id).load();
  progress(0.05);
  const b = new EnvBuilder(BUILD[quality]);
  mod.default(b);
  return b.build(mod.lighting, (p) => progress(0.05 + p * 0.95));
}
