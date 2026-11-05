import { useEffect, useRef } from 'react';
import type { Color } from 'chess.js';
import { motion } from 'framer-motion';
import { PIECE_IMG } from '../assets/pieces';
import { VALUE } from '../chess/analysis';
import { fmtEval, type MoveReport, type Verdict } from '../coach/report';
import { winPct } from '../engine/stockfish';
import { Badge, ThinkingDots, cx, type Tone } from '../ui/primitives';

export const VERDICT: Record<Verdict, { label: string; tone: Tone; mark: string }> = {
  // Beginner-friendly labels — no chess jargon.
  best: { label: 'Best move', tone: 'good', mark: '★' },
  excellent: { label: 'Great', tone: 'good', mark: '!' },
  good: { label: 'Good', tone: 'brand', mark: '✓' },
  forced: { label: 'Only move', tone: 'neutral', mark: '→' },
  inaccuracy: { label: 'Could be better', tone: 'learn', mark: '~' },
  mistake: { label: 'Mistake', tone: 'bad', mark: '?' },
  blunder: { label: 'Big mistake', tone: 'bad', mark: '!!' },
  checkmate: { label: 'Checkmate', tone: 'good', mark: '#' },
};
export function VerdictBadge({ v }: { v: Verdict }) {
  const m = VERDICT[v];
  return <Badge tone={m.tone}><span className="font-mono text-[11px]">{m.mark}</span>{m.label}</Badge>;
}

export function EvalBar({ cp, mate, orientation }: { cp: number; mate: number | null; orientation: Color }) {
  const white = mate !== null ? (mate > 0 || (mate === 0 && cp > 0) ? 100 : 0) : winPct(cp);
  const whiteBottom = orientation === 'w';
  const label = fmtEval(cp, mate);
  return (
    <div className="relative w-2 shrink-0 overflow-hidden rounded-full bg-[rgb(40,44,40)] sm:w-2.5" role="img" aria-label={`Engine evaluation ${label}`} title={`Evaluation ${label}`}>
      <motion.div className={`absolute inset-x-0 ${whiteBottom ? 'bottom-0' : 'top-0'} bg-[rgb(244,242,236)]`}
        animate={{ height: `${white}%` }} transition={{ type: 'spring', stiffness: 70, damping: 18 }} />
      <div className="absolute inset-x-0 top-1/2 h-px bg-learn/70" />
    </div>
  );
}

export function capturedBy(records: { color: Color; captured?: string }[], color: Color) {
  return records.filter((r) => r.color === color && r.captured).map((r) => r.captured!);
}
export const capValue = (xs: string[]) => xs.reduce((s, t) => s + VALUE[t as keyof typeof VALUE], 0);

export function PlayerBar({ name, detail, color, captured, lead, toMove, thinking }: {
  name: string; detail: string; color: Color; captured: string[]; lead: number; toMove: boolean; thinking?: boolean;
}) {
  const order = ['q', 'r', 'b', 'n', 'p'];
  const sorted = [...captured].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const capColor = color === 'w' ? 'b' : 'w';
  return (
    <div className="flex h-12 items-center gap-3">
      <div className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-shadow', color === 'w' ? 'bg-[rgb(244,242,236)]' : 'bg-[rgb(40,44,40)]', toMove && 'ring-2 ring-lime ring-offset-2 ring-offset-bg')}>
        <img src={PIECE_IMG[color + 'k']} alt="" className="h-6 w-6" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="truncate">{name}</span>
          {thinking && <ThinkingDots label={`${name} is thinking`} />}
        </div>
        <div className="flex h-4 items-center">
          {sorted.length ? sorted.map((t, i) => <img key={i} src={PIECE_IMG[capColor + t]} alt="" className="-mr-1.5 h-4 w-4 opacity-90" />) : <span className="truncate text-xs text-muted">{detail}</span>}
          {lead > 0 && <span className="ml-2.5 text-xs font-medium text-muted">+{lead}</span>}
        </div>
      </div>
    </div>
  );
}

export function Legend({ className }: { className?: string }) {
  const items: [string, string][] = [['bg-good', 'Attack'], ['bg-defend', 'Defence'], ['bg-bad', 'Threat'], ['bg-learn', 'Learning moment']];
  return (
    <div className={cx('flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted', className)}>
      {items.map(([c, t]) => <span key={t} className="flex items-center gap-1.5"><span className={`h-1.5 w-3.5 rounded-full ${c}`} />{t}</span>)}
    </div>
  );
}

/** Horizontal move history ("1. e4 e5 2. Nf3 …") with verdict markers; click to view a position. */
export function MoveStrip({ moves, current, onPick }: { moves: { ply: number; san: string; report?: MoveReport }[]; current: number | null; onPick: (ply: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ left: ref.current.scrollWidth, behavior: 'smooth' }); }, [moves.length]);
  if (!moves.length) return <div className="flex h-9 items-center text-sm text-muted">Moves will appear here.</div>;
  return (
    <div ref={ref} className="scroll-thin flex h-9 items-center gap-0.5 overflow-x-auto whitespace-nowrap" aria-label="Move history">
      {moves.map((m) => {
        const v = m.report?.verdict;
        const dot = v === 'blunder' || v === 'mistake' ? 'bg-bad' : v === 'inaccuracy' ? 'bg-learn' : v === 'best' ? 'bg-good' : null;
        return (
          <span key={m.ply} className="flex items-center">
            {m.ply % 2 === 1 && <span className="ml-1.5 mr-0.5 font-mono text-xs text-muted">{Math.ceil(m.ply / 2)}.</span>}
            <button onClick={() => onPick(m.ply)} aria-current={current === m.ply}
              className={cx('relative rounded-md px-1.5 py-0.5 font-mono text-sm transition-colors', current === m.ply ? 'bg-ink text-bg' : 'hover:bg-surface2')}>
              {m.san}
              {dot && <span className={`absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full ${dot}`} />}
            </button>
          </span>
        );
      })}
    </div>
  );
}

export function EvalGraph({ series, onPick, current }: { series: number[]; onPick?: (ply: number) => void; current?: number }) {
  if (!series.length) return null;
  const w = 600, h = 110;
  const pts = [50, ...series].map((v, i) => [(i / Math.max(1, series.length)) * w, h - (v / 100) * h]);
  const path = `M0,${h} ` + pts.map(([x, y]) => `L${x.toFixed(1)},${y.toFixed(1)}`).join(' ') + ` L${w},${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-28 w-full cursor-pointer overflow-hidden rounded-xl bg-[rgb(40,44,40)]" preserveAspectRatio="none" role="img" aria-label="Advantage over the game; click to jump to a move"
      onClick={(e) => {
        const r = (e.currentTarget as SVGElement).getBoundingClientRect();
        onPick?.(Math.max(1, Math.min(series.length, Math.round(((e.clientX - r.left) / r.width) * series.length))));
      }}>
      <path d={path} fill="rgb(244 242 236)" />
      <line x1="0" x2={w} y1={h / 2} y2={h / 2} stroke="rgb(var(--learn))" strokeDasharray="4 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      {current !== undefined && current > 0 && <line x1={(current / series.length) * w} x2={(current / series.length) * w} y1="0" y2={h} stroke="rgb(var(--lime))" strokeWidth="3" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}
