import { Check } from 'lucide-react';
import { useState } from 'react';
import { Button, Meter } from '@/components/ui';
import { WeaponPreview } from '@/components/WeaponPreview';
import { useProfile } from '@/stores/profileStore';
import { getWeapon, WEAPONS, type WeaponId } from '@/weapons/catalog';

export default function Armory() {
  const { loadout, setLoadout } = useProfile();
  const [id, setId] = useState<WeaponId>(getWeapon(loadout.weapon).id);
  const w = getWeapon(id);
  const rows: [string, string, number][] = [
    ['Cadence', `${w.rpm} coups/min`, (w.rpm - 400) / 500],
    ['Visée', `${Math.round(w.adsTime * 1000)} ms`, 1 - (w.adsTime - 0.1) / 0.25],
    ['Sortie de sprint', `${Math.round(w.sprintToFire * 1000)} ms`, 1 - (w.sprintToFire - 0.05) / 0.25],
    ['Mobilité', `${Math.round(w.mobility * 100)} %`, (w.mobility - 0.85) / 0.25],
    ['Contrôle du recul', `${w.recoil.pitch.toFixed(2).replace('.', ',')}° par tir`, 1 - w.recoil.pitch / 1.1],
    ['Chargeur', `${w.magazine} balles`, w.magazine / 45],
  ];
  return (
    <div className="scroll flex h-full flex-col gap-6 px-[max(1rem,2.6vw)] py-6 lg:flex-row lg:gap-10">
      <nav aria-label="Armes" className="flex shrink-0 gap-px overflow-x-auto lg:w-64 lg:flex-col">
        {WEAPONS.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={`shrink-0 px-4 py-3 text-left transition-colors duration-100 ${x.id === id ? 'bg-text text-ink' : 'bg-panel hover:bg-raised'}`}>
            <span className="display flex items-center justify-between gap-3 text-[1.35rem]">{x.name}{loadout.weapon === x.id && <Check size={18} aria-label="Équipée" />}</span>
            <span className={`text-[0.85rem] ${x.id === id ? 'text-ink/70' : 'text-dim'}`}>{x.kind}</span>
          </button>
        ))}
      </nav>
      <div className="relative min-h-64 flex-1 bg-[radial-gradient(ellipse_at_50%_45%,#23272b,transparent_70%)]"><WeaponPreview id={id} /></div>
      <aside className="shrink-0 lg:w-80">
        <h1 className="display text-4xl">{w.name}</h1>
        <p className="mt-2 mb-5 text-dim">{w.description}</p>
        <dl className="space-y-3.5">
          {rows.map(([l, v, k]) => (
            <div key={l}>
              <div className="mb-1.5 flex justify-between text-[0.9rem]"><dt>{l}</dt><dd className="num">{v}</dd></div>
              <Meter value={Math.max(0.04, Math.min(1, k))} max={1} label={l} />
            </div>
          ))}
        </dl>
        <Button variant="primary" className="mt-6 w-full" disabled={loadout.weapon === id} onClick={() => setLoadout({ weapon: id })}>{loadout.weapon === id ? 'Équipée' : 'Équiper'}</Button>
      </aside>
    </div>
  );
}
