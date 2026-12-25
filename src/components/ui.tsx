import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

type Variant = 'primary' | 'solid' | 'quiet';

export function Button({ variant = 'solid', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const look = {
    primary: 'bg-accent text-white hover:brightness-110 text-lg px-7 h-13',
    solid: 'bg-raised text-text hover:bg-text hover:text-ink px-5 h-11',
    quiet: 'text-dim hover:text-text px-3 h-11',
  }[variant];
  return <button type="button" className={`display inline-flex items-center justify-center gap-2.5 whitespace-nowrap transition-colors duration-100 disabled:opacity-35 ${look} ${className}`} {...p} />;
}

export function Panel({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col bg-panel/92 p-4 ${className}`}>
      {title && (
        <header className="mb-3 flex min-h-6 items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-dim">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note, big }: { label: string; value: ReactNode; note?: ReactNode; big?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[0.8rem] text-dim">{label}</div>
      <div className={`num truncate ${big ? 'text-4xl' : 'text-2xl'} leading-tight`}>{value}</div>
      {note && <div className="text-[0.8rem] text-dim">{note}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, wrap }: { value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string; wrap?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex gap-px ${wrap ? 'flex-wrap' : ''}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`h-10 flex-1 px-3.5 text-[0.9rem] font-semibold whitespace-nowrap transition-colors duration-100 disabled:opacity-35 ${o.value === value ? 'bg-text text-ink' : 'bg-raised text-dim hover:text-text'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step, onChange, display, help }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; display: string; help?: string }) {
  const fill = { '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties;
  return (
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-6 border-b border-line py-2.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem]">
      <span className="min-w-0">
        <span className="block text-[0.95rem]">{label}</span>
        {help && <span className="block text-[0.8rem] text-faint">{help}</span>}
      </span>
      <input className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto" type="range" aria-label={label} min={min} max={max} step={step} value={value} style={fill} onChange={(e) => onChange(Number(e.target.value))} />
      <output className="num col-start-2 row-start-1 text-right text-[0.95rem] whitespace-nowrap md:col-start-3">{display}</output>
    </label>
  );
}

export function Toggle({ label, value, onChange, help }: { label: string; value: boolean; onChange: (v: boolean) => void; help?: string }) {
  return (
    <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)} className="flex w-full items-center justify-between gap-6 border-b border-line py-3 text-left hover:bg-raised/50">
      <span>
        <span className="block text-[0.95rem]">{label}</span>
        {help && <span className="block text-[0.8rem] text-faint">{help}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <span className="text-[0.85rem] text-dim">{value ? 'Activé' : 'Désactivé'}</span>
        <span className={`flex h-5 w-10 items-center p-0.5 transition-colors ${value ? 'justify-end bg-accent' : 'justify-start bg-[#3a4045]'}`}>
          <span className="h-4 w-4 bg-white" />
        </span>
      </span>
    </button>
  );
}

export function Swatches({ label, value, colors, onChange }: { label: string; value: string; colors: { hex: string; name: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
      <span className="text-[0.95rem]">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex gap-2">
        {colors.map((c) => (
          <button key={c.hex} type="button" role="radio" aria-checked={c.hex === value} aria-label={c.name} title={c.name} onClick={() => onChange(c.hex)} className={`h-8 w-8 border-2 ${c.hex === value ? 'border-white' : 'border-transparent hover:border-faint'}`}>
            <span className="block h-full w-full" style={{ background: c.hex }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const p = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full bg-[#33393e]">
      <div className="h-full bg-accent" style={{ width: `${p}%` }} />
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="py-6 text-[0.95rem] text-dim">{children}</p>;
