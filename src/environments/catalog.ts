import type { EnvBuilder } from './EnvBuilder';
import type { Lighting } from './types';

/** Catalogue des lieux, sans dépendance à Three.js : les menus restent légers. */
export interface EnvironmentInfo {
  id: string;
  name: string;
  tag: string;
  description: string;
  /** Niveau requis. */
  level: number;
  /** Adapte les distances d'un mode à la taille du lieu. */
  distance: number;
  /** Vitesse minimale imposée aux cibles (décor avancé). */
  minSpeed: number;
  load: () => Promise<{ default: (b: EnvBuilder) => void; lighting: Lighting }>;
}

export const ENVIRONMENTS: EnvironmentInfo[] = [
  { id: 'range', name: 'Shooting Range', tag: '8–45 m', description: 'Stand militaire à ciel ouvert. Quatre postes de tir, lignes dégagées.', level: 1, distance: 1, minSpeed: 0, load: () => import('./range') },
  { id: 'cqb', name: 'Close Quarters', tag: '3–12 m', description: 'Maison de tir intérieure. Cibles proches, angles serrés.', level: 1, distance: 0.52, minSpeed: 0, load: () => import('./cqb') },
  { id: 'urban', name: 'Urban Training', tag: '6–40 m', description: 'Rue barricadée. Tireurs aux fenêtres et sur la passerelle.', level: 2, distance: 1.05, minSpeed: 0, load: () => import('./urban') },
  { id: 'advanced', name: 'Advanced Training', tag: '8–45 m', description: 'Terminal de fret de nuit. Toutes les cibles sont mobiles.', level: 3, distance: 1.2, minSpeed: 1.4, load: () => import('./advanced') },
];

export const getEnvironment = (id: string) => ENVIRONMENTS.find((e) => e.id === id) ?? ENVIRONMENTS[0];
