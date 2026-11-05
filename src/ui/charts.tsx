// Small, purposeful SVG charts. Every chart answers one question; no decoration-only stats.
import { motion } from 'framer-motion';

export function LineChart({ values, height = 160, min = 0, max = 100, labels, unit = '%', ariaLabel }: {
  values: number[]; height?: number; min?: number; max?: number; labels?: string[]; unit?: string; ariaLabel: string;
}) {
  const w = 600;
  if (values.length < 2) return <div className="grid place-items-center text-sm text-muted" style={{ height }}>Play a few more games to see a trend.</div>;
  const pad = 8;
  const x = (i: number) => pad + (i / (values.length - 1)) * (w - pad * 2);
  const y = (v: number) => pad + (1 - (v - min) / (max - min)) * (height - pad * 2);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1)},${height} L${x(0)},${height} Z`;
  const last = values[values.length - 1];
  return (
    <figure aria-label={ariaLabel}>
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full overflow-visible" style={{ height }} preserveAspectRatio="none" role="img" aria-label={ariaLabel}>
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={0} x2={w} y1={pad + t * (height - pad * 2)} y2={pad + t * (height - pad * 2)} stroke="rgb(var(--line))" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />)}
        <motion.path d={area} fill="rgb(var(--brand) / 0.08)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} />
        <motion.path d={line} fill="none" stroke="rgb(var(--brand))" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, ease: 'easeOut' }} />
        <circle cx={x(values.length - 1)} cy={y(last)} r={5} fill="rgb(var(--lime))" stroke="rgb(var(--ink))" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </svg>
      {labels && (
        <figcaption className="mt-2 flex justify-between text-xs text-muted">
          <span>{labels[0]}</span><span>{labels[labels.length - 1]} · {Math.round(last)}{unit}</span>
        </figcaption>
      )}
    </figure>
  );
}

export function Donut({ parts, size = 120, stroke = 14, center, ariaLabel }: { parts: { value: number; color: string; label: string }[]; size?: number; stroke?: number; center?: React.ReactNode; ariaLabel: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={ariaLabel}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface2))" strokeWidth={stroke} />
        {parts.map((p, i) => {
          const len = (p.value / total) * c;
          const off = acc;
          acc += len;
          return p.value > 0 ? (
            <motion.circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={stroke}
              strokeDasharray={`${Math.max(0, len - 2)} ${c}`} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: -off }} transition={{ duration: 0.9, delay: i * 0.1 }} />
          ) : null;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{center}</div>
    </div>
  );
}

export function BarList({ items, tone = 'bad', empty }: { items: { label: string; value: number; action?: () => void; actionLabel?: string }[]; tone?: 'bad' | 'good' | 'brand'; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const color = tone === 'bad' ? 'bg-bad/70' : tone === 'good' ? 'bg-good/70' : 'bg-brand/70';
  if (!items.length) return <p className="py-4 text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((it, i) => (
        <li key={it.label}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span>{it.label}</span>
            <span className="flex items-center gap-3">
              {it.action && <button onClick={it.action} className="text-xs font-medium text-brand hover:underline">{it.actionLabel ?? 'Practise'}</button>}
              <span className="tabular-nums text-muted">{it.value}×</span>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface2">
            <motion.div className={`h-full rounded-full ${color}`} initial={{ width: 0 }} animate={{ width: `${(it.value / max) * 100}%` }} transition={{ delay: i * 0.06, type: 'spring', stiffness: 90, damping: 20 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 7-week activity heatmap — answers "how consistent am I?" */
export function ActivityGrid({ days }: { days: Record<string, number> }) {
  const cells: { date: string; v: number }[] = [];
  const today = new Date();
  for (let i = 48; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const k = d.toISOString().slice(0, 10);
    cells.push({ date: k, v: days[k] ?? 0 });
  }
  const shade = (v: number) => (v === 0 ? 'bg-surface2' : v < 20 ? 'bg-brand/30' : v < 40 ? 'bg-brand/60' : 'bg-brand');
  return (
    <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label="Daily activity for the last 7 weeks">
      {cells.map((c) => <div key={c.date} title={`${c.date}: ${c.v} XP`} className={`h-3.5 w-3.5 rounded-[4px] ${shade(c.v)}`} />)}
    </div>
  );
}
