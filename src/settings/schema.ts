import type { CameraSettings } from '@/camera/CameraRig';
import type { LookSettings, StickCurve } from '@/controls/sensitivity';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type HomeLayout = 'standard' | 'inverse' | 'focus';
export type WidgetId = 'quick' | 'stats' | 'sessions' | 'challenges' | 'level' | 'environment';

export interface MovementSettings {
  runSpeed: number;
  sprintSpeed: number;
  acceleration: number;
  deceleration: number;
  jumpHeight: number;
  autoSprint: boolean;
  crouchToggle: boolean;
}

export interface GamepadSettings {
  stickX: number;
  stickY: number;
  stickAds: number;
  deadzone: number;
  curve: StickCurve;
  aimAssist: number;
  invertY: boolean;
  vibration: boolean;
}

export interface GraphicsSettings {
  quality: Quality;
  performanceMode: boolean;
  adaptiveResolution: boolean;
  showFps: boolean;
}

export interface GameplaySettings {
  recoil: number;
  infiniteAmmo: boolean;
  countdown: boolean;
  targetColor: string;
  crosshairColor: string;
  crosshairSize: number;
  crosshairGap: number;
  crosshairDot: boolean;
  weaponVisible: boolean;
  adsToggle: boolean;
}

export interface InterfaceSettings {
  accent: string;
  layout: HomeLayout;
  widgets: { id: WidgetId; on: boolean }[];
  reducedMotion: boolean;
  unlockAll: boolean;
}

export interface AudioSettings {
  master: number;
  weapon: number;
  hits: number;
  steps: number;
}

export interface Settings {
  look: LookSettings & { dpi: number };
  gamepad: GamepadSettings;
  camera: CameraSettings;
  movement: MovementSettings;
  graphics: GraphicsSettings;
  gameplay: GameplaySettings;
  ui: InterfaceSettings;
  audio: AudioSettings;
}

export type Section = keyof Settings;

export const isXbox = () => typeof navigator !== 'undefined' && /xbox/i.test(navigator.userAgent);
export const isTouch = () =>
  typeof matchMedia !== 'undefined' && !isXbox() && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

export function defaultSettings(): Settings {
  const quality: Quality = isTouch() ? 'low' : isXbox() ? 'medium' : 'high';
  return {
    look: { sensX: 6, sensY: 6, adsSens: 1, adsRelative: true, invertX: false, invertY: false, cursorSpeed: 1, dpi: 800 },
    gamepad: { stickX: 7, stickY: 6, stickAds: 0.9, deadzone: 0.08, curve: 'dynamic', aimAssist: 0.4, invertY: false, vibration: true },
    camera: { fov: isXbox() ? 100 : 105, sprintFov: 5, cameraBob: 0.45, headBob: 0.35, tilt: 0.5, landing: 0.6 },
    movement: { runSpeed: 5.1, sprintSpeed: 6.9, acceleration: 58, deceleration: 46, jumpHeight: 1, autoSprint: false, crouchToggle: false },
    graphics: { quality, performanceMode: false, adaptiveResolution: true, showFps: false },
    gameplay: {
      recoil: 0.35, infiniteAmmo: true, countdown: true, targetColor: '#ff4a3d', crosshairColor: '#f4f6f7',
      crosshairSize: 7, crosshairGap: 5, crosshairDot: true, weaponVisible: true, adsToggle: false,
    },
    ui: {
      accent: '#e5383b', layout: 'standard', reducedMotion: false, unlockAll: false,
      widgets: [
        { id: 'quick', on: true }, { id: 'stats', on: true }, { id: 'sessions', on: true },
        { id: 'challenges', on: true }, { id: 'level', on: true }, { id: 'environment', on: false },
      ],
    },
    audio: { master: 0.6, weapon: 0.6, hits: 0.8, steps: 0.4 },
  };
}

export interface SliderField {
  kind: 'slider';
  key: string;
  label: string;
  help?: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  percent?: boolean;
}
export interface ToggleField {
  kind: 'toggle';
  key: string;
  label: string;
  help?: string;
}
export interface ChoiceField {
  kind: 'choice';
  key: string;
  label: string;
  help?: string;
  options: { value: string; label: string }[];
}
export type Field = SliderField | ToggleField | ChoiceField;

const pct = (key: string, label: string, help?: string, max = 1): SliderField => ({ kind: 'slider', key, label, help, min: 0, max, step: 0.05, percent: true });

/** Description des réglages : l'interface et la validation des imports en découlent. */
export const FIELDS: Record<Section, Field[]> = {
  look: [
    { kind: 'slider', key: 'sensX', label: 'Sensibilité horizontale', help: 'Même échelle que Call of Duty sur PC.', min: 0.5, max: 30, step: 0.1 },
    { kind: 'slider', key: 'sensY', label: 'Sensibilité verticale', min: 0.5, max: 30, step: 0.1 },
    { kind: 'slider', key: 'adsSens', label: 'Sensibilité en visée (ADS)', min: 0.2, max: 2, step: 0.01, unit: '×' },
    { kind: 'toggle', key: 'adsRelative', label: 'ADS relative au zoom', help: 'Garde le même ressenti quand l’optique grossit.' },
    { kind: 'slider', key: 'cursorSpeed', label: 'Vitesse du curseur', help: 'Multiplicateur global, pour corriger un écart avec votre jeu.', min: 0.25, max: 3, step: 0.05, unit: '×' },
    { kind: 'slider', key: 'dpi', label: 'DPI de la souris', help: 'Sert uniquement au calcul des cm/360°.', min: 200, max: 6400, step: 50 },
    { kind: 'toggle', key: 'invertX', label: 'Inverser l’axe horizontal' },
    { kind: 'toggle', key: 'invertY', label: 'Inverser l’axe vertical' },
  ],
  gamepad: [
    { kind: 'slider', key: 'stickX', label: 'Sensibilité horizontale du stick', min: 1, max: 20, step: 0.5 },
    { kind: 'slider', key: 'stickY', label: 'Sensibilité verticale du stick', min: 1, max: 20, step: 0.5 },
    { kind: 'slider', key: 'stickAds', label: 'Multiplicateur en visée', min: 0.3, max: 1.5, step: 0.05, unit: '×' },
    { kind: 'choice', key: 'curve', label: 'Courbe de réponse', options: [{ value: 'dynamic', label: 'Dynamique' }, { value: 'standard', label: 'Standard' }, { value: 'linear', label: 'Linéaire' }] },
    { kind: 'slider', key: 'deadzone', label: 'Zone morte', min: 0, max: 0.3, step: 0.01, percent: true },
    pct('aimAssist', 'Assistance à la visée', 'Ralentit le stick près d’une cible. À 0, aucune aide.'),
    { kind: 'toggle', key: 'invertY', label: 'Inverser l’axe vertical' },
    { kind: 'toggle', key: 'vibration', label: 'Vibrations' },
  ],
  camera: [
    { kind: 'slider', key: 'fov', label: 'Champ de vision (FOV)', help: 'Horizontal, référence 16:9, comme Call of Duty.', min: 60, max: 120, step: 1, unit: '°' },
    { kind: 'slider', key: 'sprintFov', label: 'FOV ajouté pendant le sprint', min: 0, max: 15, step: 1, unit: '°' },
    pct('cameraBob', 'Camera bob', 'Balancement de position à la marche.'),
    pct('headBob', 'Head bob', 'Léger roulis à chaque pas.'),
    pct('tilt', 'Inclinaison de la caméra', 'Lors des déplacements latéraux et des glissades.'),
    pct('landing', 'Flexion au saut'),
  ],
  movement: [
    { kind: 'slider', key: 'runSpeed', label: 'Vitesse de déplacement', min: 3, max: 8, step: 0.1, unit: 'm/s' },
    { kind: 'slider', key: 'sprintSpeed', label: 'Vitesse de sprint', min: 4, max: 11, step: 0.1, unit: 'm/s' },
    { kind: 'slider', key: 'acceleration', label: 'Accélération', min: 10, max: 120, step: 1, unit: 'm/s²' },
    { kind: 'slider', key: 'deceleration', label: 'Décélération', min: 10, max: 120, step: 1, unit: 'm/s²' },
    { kind: 'slider', key: 'jumpHeight', label: 'Hauteur de saut', min: 0.5, max: 1.6, step: 0.05, unit: 'm' },
    { kind: 'toggle', key: 'autoSprint', label: 'Sprint automatique' },
    { kind: 'toggle', key: 'crouchToggle', label: 'Accroupi : bascule au clavier', help: 'Sinon, maintenir la touche.' },
  ],
  graphics: [
    { kind: 'choice', key: 'quality', label: 'Qualité graphique', options: [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }, { value: 'ultra', label: 'Ultra' }] },
    { kind: 'toggle', key: 'performanceMode', label: 'Mode performance', help: 'Coupe les ombres et les particules, réduit la résolution.' },
    { kind: 'toggle', key: 'adaptiveResolution', label: 'Résolution adaptative', help: 'Baisse la résolution si la fluidité chute.' },
    { kind: 'toggle', key: 'showFps', label: 'Afficher les images par seconde' },
  ],
  gameplay: [
    pct('recoil', 'Recul de l’arme', 'À 0, la visée ne bouge jamais au tir.'),
    { kind: 'toggle', key: 'infiniteAmmo', label: 'Munitions illimitées' },
    { kind: 'toggle', key: 'countdown', label: 'Compte à rebours' },
    { kind: 'toggle', key: 'adsToggle', label: 'Visée : bascule à la souris', help: 'Sinon, maintenir le clic droit.' },
    { kind: 'toggle', key: 'weaponVisible', label: 'Afficher l’arme' },
    { kind: 'slider', key: 'crosshairSize', label: 'Taille du viseur', min: 0, max: 20, step: 1, unit: 'px' },
    { kind: 'slider', key: 'crosshairGap', label: 'Écart du viseur', min: 0, max: 16, step: 1, unit: 'px' },
    { kind: 'toggle', key: 'crosshairDot', label: 'Point central' },
  ],
  ui: [
    { kind: 'choice', key: 'layout', label: 'Disposition de l’accueil', options: [{ value: 'standard', label: 'Menu à gauche' }, { value: 'inverse', label: 'Menu à droite' }, { value: 'focus', label: 'Menu seul' }] },
    { kind: 'toggle', key: 'reducedMotion', label: 'Réduire les animations' },
    { kind: 'toggle', key: 'unlockAll', label: 'Débloquer tous les environnements' },
  ],
  audio: [pct('master', 'Volume général'), pct('weapon', 'Armes'), pct('hits', 'Impacts sur cible'), pct('steps', 'Déplacements')],
};

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Fusionne une source inconnue (stockage local, fichier importé) avec les
 * valeurs par défaut. Toute valeur absente, du mauvais type ou hors limites
 * est ignorée ou bornée : un fichier abîmé ne peut pas casser l'application.
 */
export function sanitizeSettings(raw: unknown): Settings {
  const out = defaultSettings();
  if (!raw || typeof raw !== 'object') return out;
  for (const section of Object.keys(out) as Section[]) {
    const src = (raw as Record<string, unknown>)[section];
    if (!src || typeof src !== 'object') continue;
    const dst = out[section] as unknown as Record<string, unknown>;
    const from = src as Record<string, unknown>;
    for (const f of FIELDS[section]) {
      const v = from[f.key];
      if (f.kind === 'slider' && typeof v === 'number' && Number.isFinite(v)) dst[f.key] = Math.min(f.max, Math.max(f.min, v));
      if (f.kind === 'toggle' && typeof v === 'boolean') dst[f.key] = v;
      if (f.kind === 'choice' && f.options.some((o) => o.value === v)) dst[f.key] = v;
    }
    for (const k of ['accent', 'targetColor', 'crosshairColor']) if (k in dst && typeof from[k] === 'string' && HEX.test(from[k])) dst[k] = from[k];
    if (section === 'ui' && Array.isArray(from.widgets)) {
      const known = out.ui.widgets;
      const seen = new Map<WidgetId, boolean>();
      for (const w of from.widgets as { id?: WidgetId; on?: unknown }[])
        if (w && known.some((k) => k.id === w.id)) seen.set(w.id!, !!w.on);
      for (const w of known) if (!seen.has(w.id)) seen.set(w.id, w.on);
      out.ui.widgets = [...seen].map(([id, on]) => ({ id, on }));
    }
  }
  return out;
}
