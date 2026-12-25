/** Marque originale : deux lignes de visée qui convergent vers un point. */
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const lg = size === 'lg';
  return (
    <span className="inline-flex items-center gap-3" aria-label="Vantage">
      <svg viewBox="0 0 40 40" className={lg ? 'h-14 w-14' : 'h-7 w-7'} aria-hidden>
        <path d="M2 5h9l9 20-4.5 10z" fill="var(--color-text)" />
        <path d="M38 5h-9l-3.2 7.2 4.4 9.8z" fill="var(--color-text)" />
        <circle cx="23.6" cy="17.4" r="3.4" fill="var(--accent)" />
      </svg>
      <span className={`display ${lg ? 'text-6xl' : 'text-2xl'}`} style={{ fontStretch: '80%', letterSpacing: '0.02em' }}>Vantage</span>
    </span>
  );
}
