export type WeaponId = 'sp46' | 'sk45' | 'rm5' | 'px9';

export interface WeaponStats {
  id: WeaponId;
  name: string;
  kind: string;
  description: string;
  rpm: number;
  auto: boolean;
  magazine: number;
  /** Durées en secondes. */
  adsTime: number;
  sprintToFire: number;
  reload: number;
  /** Multiplicateur de vitesse de déplacement. */
  mobility: number;
  zoom: number;
  recoil: { pitch: number; yaw: number };
  /** Couleur du son de tir. */
  sound: { body: number; crack: number; length: number };
}

/** Armes originales, inspirées de l'esprit des SMG de MW3 (Superi 46, Striker). */
export const WEAPONS: WeaponStats[] = [
  { id: 'sp46', name: 'SP-46 VESPER', kind: 'Pistolet-mitrailleur', description: 'Compact et nerveux, dans l’esprit du Superi 46. Cadence élevée, recul souple.', rpm: 830, auto: true, magazine: 40, adsTime: 0.2, sprintToFire: 0.13, reload: 1.7, mobility: 1.03, zoom: 1.25, recoil: { pitch: 0.42, yaw: 0.16 }, sound: { body: 150, crack: 3200, length: 0.16 } },
  { id: 'sk45', name: 'SK-45 MARTEAU', kind: 'Pistolet-mitrailleur', description: 'Lourd et droit, dans l’esprit du Striker. Cadence posée, frappe franche.', rpm: 640, auto: true, magazine: 30, adsTime: 0.22, sprintToFire: 0.15, reload: 1.9, mobility: 1, zoom: 1.25, recoil: { pitch: 0.55, yaw: 0.12 }, sound: { body: 105, crack: 2300, length: 0.2 } },
  { id: 'rm5', name: 'RM-5 CADRE', kind: 'Fusil d’assaut', description: 'Stable à distance. Plus lent à épauler, idéal pour le suivi.', rpm: 720, auto: true, magazine: 30, adsTime: 0.26, sprintToFire: 0.21, reload: 2.1, mobility: 0.95, zoom: 1.4, recoil: { pitch: 0.5, yaw: 0.2 }, sound: { body: 125, crack: 4000, length: 0.24 } },
  { id: 'px9', name: 'PX-9 ÉCLAIR', kind: 'Pistolet', description: 'Un tir par pression. Le plus mobile, sans filet.', rpm: 480, auto: false, magazine: 17, adsTime: 0.15, sprintToFire: 0.1, reload: 1.3, mobility: 1.06, zoom: 1.12, recoil: { pitch: 0.8, yaw: 0.22 }, sound: { body: 185, crack: 3600, length: 0.14 } },
];

export const getWeapon = (id: string) => WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
