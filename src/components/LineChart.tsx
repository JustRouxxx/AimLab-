import { useEffect, useRef, useState } from 'react';

export interface Point {
  label: string;
  value: number;
}

/** Graduations rondes : 0 / 500 / 1 000… */
function ticks(max: number, n = 3) {
  const raw = max / n || 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw)!;
  const out = [];
  for (let v = 0; v <= max + step * 0.999; v += step) out.push(v);
  return out;
}

/** Courbe à série unique, avec repère et infobulle au survol. */
export function LineChart({ data, format, height = 170, name, xLabels = true }: { data: Point[]; format: (v: number) => string; height?: number; name: string; xLabels?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.max(160, e.contentRect.width)));
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);

  const T = ticks(Math.max(...data.map((d) => d.value), 1e-6));
  const top = T[T.length - 1];
  const L = Math.max(...T.map((t) => format(t).length)) * 7 + 14;
  const R = 14;
  const B = xLabels ? 24 : 8;
  const H = height;
  const x = (i: number) => (data.length === 1 ? (L + w - R) / 2 : L + (i / (data.length - 1)) * (w - L - R));
  const y = (v: number) => 10 + (1 - v / top) * (H - B - 10);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join('');
  const last = data.length - 1;
  const hover = at !== null && at <= last ? at : null;
  const pick = (cx: number) => {
    const r = ref.current!.getBoundingClientRect();
    setAt(Math.max(0, Math.min(last, Math.round(((cx - r.left - L) / (w - L - R)) * last))));
  };

  return (
    <div
      ref={ref}
      className="relative w-full"
      tabIndex={0}
      data-nonav
      role="img"
      aria-label={`${name} : ${data.length} points, dernier ${format(data[last].value)}`}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerLeave={() => setAt(null)}
      onBlur={() => setAt(null)}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.stopPropagation();
        setAt(Math.max(0, Math.min(last, (at ?? last) + d)));
      }}
    >
      <svg width={w} height={H} className="block">
        {T.map((t) => (
          <g key={t}>
            <line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-dim)">{format(t)}</text>
          </g>
        ))}
        {data.length > 1 && <path d={`${line}L${x(last)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--accent)" opacity="0.1" />}
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={8} y2={H - B} stroke="var(--color-faint)" />}
        <circle cx={x(hover ?? last)} cy={y(data[hover ?? last].value)} r="4.5" fill="var(--accent)" stroke="var(--color-panel)" strokeWidth="2" />
        {xLabels && data.length > 1 && (
          <>
            <text x={L} y={H - 5} fontSize="12" fill="var(--color-dim)">{data[0].label}</text>
            <text x={w - R} y={H - 5} fontSize="12" textAnchor="end" fill="var(--color-dim)">{data[last].label}</text>
          </>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 z-10 bg-text px-2.5 py-1.5 text-[0.8rem] whitespace-nowrap text-ink" style={{ left: Math.min(Math.max(x(hover), 60), w - 60), transform: 'translateX(-50%)' }}>
          <span className="num text-[0.95rem]">{format(data[hover].value)}</span> <span className="opacity-70">{data[hover].label}</span>
        </div>
      )}
    </div>
  );
}
