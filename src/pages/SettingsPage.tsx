import { SettingsPanel } from '@/components/SettingsPanel';

export default function SettingsPage() {
  return (
    <div className="flex h-full flex-col px-[max(1rem,2.6vw)] py-6">
      <h1 className="display mb-6 text-5xl">Réglages</h1>
      <SettingsPanel />
    </div>
  );
}
