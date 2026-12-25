import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultSettings, sanitizeSettings, type Section, type Settings } from '@/settings/schema';

interface SettingsState {
  settings: Settings;
  set: <S extends Section>(section: S, patch: Partial<Settings[S]>) => void;
  reset: (section?: Section) => void;
  replace: (s: unknown) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      settings: defaultSettings(),
      set: (section, patch) => set((s) => ({ settings: { ...s.settings, [section]: { ...s.settings[section], ...patch } } })),
      reset: (section) =>
        set((s) => ({ settings: section ? { ...s.settings, [section]: defaultSettings()[section] } : defaultSettings() })),
      replace: (raw) => set({ settings: sanitizeSettings(raw) }),
    }),
    {
      name: 'vantage.settings',
      version: 1,
      partialize: (s) => ({ settings: s.settings }),
      merge: (saved, current) => ({ ...current, settings: sanitizeSettings((saved as { settings?: unknown } | undefined)?.settings) }),
    },
  ),
);
