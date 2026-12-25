import type { CollisionWorld } from '@/movement/CollisionWorld';
import type * as THREE from 'three';

/** Volume où des cibles peuvent apparaître. `y` est le sol du volume. */
export interface SpawnZone {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface Lighting {
  sunDir: [number, number, number];
  sunColor: string;
  sun: number;
  skyColor: string;
  groundColor: string;
  hemi: number;
  /** Couleurs du ciel : zénith, horizon, halo du soleil. */
  zenith: string;
  horizon: string;
  glow: string;
  clouds: number;
  fog: [string, number, number];
  exposure: number;
  /** Décor intérieur : pas de soleil ni d'ombre portée. */
  indoor?: boolean;
}

export interface BuiltEnvironment {
  root: THREE.Group;
  world: CollisionWorld;
  zones: SpawnZone[];
  spawn: { x: number; y: number; z: number; yaw: number };
  lighting: Lighting;
  dispose: () => void;
}
