import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';

/**
 * Format de sauvegarde versionné. C'est aussi le contrat prévu pour une future
 * synchronisation : un service distant n'aurait qu'à stocker cet objet.
 */
export interface Backup {
  app: 'vantage';
  version: 1;
  exportedAt: string;
  settings?: unknown;
  profile?: unknown;
}

export function createBackup(parts: { settings: boolean; profile: boolean }): Backup {
  const { sessions, bonusXp, claimed, goals, loadout, custom, presets } = useProfile.getState();
  return {
    app: 'vantage',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...(parts.settings && { settings: useSettings.getState().settings }),
    ...(parts.profile && { profile: { sessions, bonusXp, claimed, goals, loadout, custom, presets } }),
  };
}

export function restoreBackup(text: string, merge: boolean): string {
  let data: Partial<Backup>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Ce fichier n’est pas un JSON lisible.');
  }
  if (data?.app !== 'vantage' || data.version !== 1) throw new Error('Ce fichier n’est pas une sauvegarde Vantage.');
  const done: string[] = [];
  if (data.settings) {
    useSettings.getState().replace(data.settings);
    done.push('réglages');
  }
  if (data.profile) done.push(`${useProfile.getState().importData(data.profile, merge)} session(s)`);
  if (!done.length) throw new Error('Cette sauvegarde est vide.');
  return `Importé : ${done.join(', ')}.`;
}

export function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
