import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Square } from 'chess.js';
import {
  ArrowUp, ChevronDown, ChevronRight, Crosshair, Eye, EyeOff, HelpCircle, Lightbulb, MousePointerClick, RotateCcw, ScanSearch, Shield, ShieldAlert, Sparkles, Swords, TriangleAlert,
} from 'lucide-react';
import type { PlyRecord } from '../game/useGame';
import { inspectPiece, label as pieceLabel, type MoveReport } from 'chess-move-explainer';
import { shapeReport, winChanceSentence } from '../coach/insights';
import { QUICK_QUESTIONS } from '../coach/questions';
import { LogoMark, ThinkingDots, cx } from '../ui/primitives';
import { VerdictBadge } from './bits';
import { Terms, sanToWords } from '../coach/plain';
import type { GameSummary } from '../coach/summary';
import { useSettings } from '../lib/settings';

export interface CoachMsg { id: number; afterPly: number; from: 'you' | 'coach'; text: string; tone?: 'threat' | 'idea' | 'info'; ai?: boolean; title?: string }

type Depth = 'quick' | 'more' | 'explore';

function Insight({ icon: Icon, label, text, tone }: { icon: typeof Swords; label: string; text: string; tone: 'good' | 'defend' | 'learn' }) {
  const c = { good: 'text-good bg-good/10', defend: 'text-defend bg-defend/10', learn: 'text-learn bg-learn/15' }[tone];
  return (
    <div className="flex gap-2.5">
      <span className={cx('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md', c)}><Icon size={13} strokeWidth={2.2} aria-hidden="true" /></span>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</div>
        <p className="text-sm leading-snug"><Terms>{text}</Terms></p>
      </div>
    </div>
  );
}

function CoachAvatar() {
  return <span className="mt-0.5 shrink-0"><LogoMark size={26} /></span>;
}

function MoveMessage({ r, latest, depth, setDepth, onShow, onBetter }: {
  r: MoveReport; latest: boolean; depth: Depth; setDepth: (d: Depth) => void; onShow: () => void; onBetter: () => void;
}) {
  const s = shapeReport(r);
  const mine = r.side === 'you';
  const moveNo = `${Math.ceil(r.ply / 2)}${r.color === 'w' ? '.' : '…'}`;

  // Play announces replies when played. Don't repeat them on grading or collapse.
  if (!latest && depth === 'quick') {
    return (
      <button aria-live="off" onClick={() => setDepth('more')} className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-surface2/60">
        <span className={cx('font-mono text-xs', mine ? 'text-ink' : 'text-muted')}>{moveNo} {r.san}</span>
        <VerdictBadge v={r.verdict} />
        <span className="min-w-0 flex-1 truncate text-muted">{r.llmText ?? s.line}</span>
        <ChevronDown size={14} className="text-muted" aria-hidden="true" />
      </button>
    );
  }

  return (
    <motion.div aria-live={mine && latest ? undefined : 'off'} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
      {mine && (
        <div className="flex justify-end">
          <span className="rounded-full bg-ink px-3 py-1 text-xs text-bg">You played <span className="font-mono">{r.san}</span> <span className="opacity-60">· {sanToWords(r.san)}</span></span>
        </div>
      )}
      <div className="flex gap-2.5">
        <CoachAvatar />
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-surface p-3.5 shadow-soft">
          <div className="mb-1.5 flex items-center gap-2">
            {!mine && <span className="text-xs text-muted"><span className="font-mono">{moveNo} {r.san}</span> · {sanToWords(r.san)}</span>}
            <VerdictBadge v={r.verdict} />
            {r.llmText && <span className="ml-auto text-muted" title="Worded by AI from verified facts"><Sparkles size={13} /></span>}
          </div>
          <p className="text-[0.95rem] font-medium leading-snug"><Terms>{r.llmText ?? s.line}</Terms></p>

          {s.warnings.map((w) => (
            <div key={w} className="mt-2.5 flex gap-2 rounded-xl bg-bad/10 px-3 py-2 text-sm text-bad">
              <TriangleAlert size={15} className="mt-0.5 shrink-0" aria-hidden="true" /><span><Terms>{w}</Terms></span>
            </div>
          ))}

          {(mine || depth !== 'quick') && (s.attacking || s.defending || s.strategy) && (
            <div className="mt-3 space-y-2.5">
              {s.attacking && <Insight icon={Swords} label="Attacking" text={s.attacking} tone="good" />}
              {s.defending && <Insight icon={Shield} label="Defending" text={s.defending} tone="defend" />}
              {s.strategy && <Insight icon={Lightbulb} label="Strategy" text={s.strategy} tone="learn" />}
            </div>
          )}

          <AnimatePresence initial={false}>
            {depth !== 'quick' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="mt-3 space-y-2 border-t border-line/70 pt-3 text-sm">
                  {s.rest.map((p) => <p key={p.text} className="text-muted"><Terms>{p.text}</Terms></p>)}
                  <p className="text-muted">{winChanceSentence(r)}</p>
                  {r.better && <p><span className="font-medium text-learn">Stronger was {r.better.san}</span> — it {r.better.why}.</p>}
                  {r.threat && <p><span className="font-medium text-bad">The danger: {r.threat.san}</span> — your opponent {r.threat.why}.</p>}
                  {r.hint && (r.verdict === 'mistake' || r.verdict === 'blunder') && <p className="text-muted">There’s a strong reply for you here — try the Hint button if you’re stuck.</p>}
                </div>
                {depth === 'explore' && (
                  <div className="mt-3 rounded-xl bg-surface2/70 p-3 text-sm">
                    <div className="flex items-start gap-2 text-muted"><MousePointerClick size={15} className="mt-0.5 shrink-0" aria-hidden="true" />Click any piece on the board to see what it attacks (red) and defends (blue).</div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button onClick={onShow} className="rounded-lg bg-surface px-2.5 py-1 text-xs font-medium shadow-soft hover:bg-bg">Show this position</button>
                      {r.better && <button onClick={onBetter} className="rounded-lg bg-surface px-2.5 py-1 text-xs font-medium text-learn shadow-soft hover:bg-bg">Show {r.better.san} on the board</button>}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-3 flex gap-1 text-xs font-medium">
            {(['quick', 'more', 'explore'] as Depth[]).map((d) => (
              <button key={d} onClick={() => setDepth(d)} aria-pressed={depth === d}
                className={cx('rounded-md px-2 py-1 transition-colors', depth === d ? 'bg-surface2 text-ink' : 'text-muted hover:text-ink')}>
                {{ quick: 'Quick', more: 'More details', explore: 'Explore' }[d]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ExtraMessage({ m }: { m: CoachMsg }) {
  if (m.from === 'you') {
    return <div className="flex justify-end"><span className="max-w-[85%] rounded-2xl rounded-tr-md bg-ink px-3.5 py-2 text-sm text-bg">{m.text}</span></div>;
  }
  const tone = m.tone === 'threat' ? 'bg-bad/[0.07] ring-1 ring-bad/20' : m.tone === 'idea' ? 'bg-learn/[0.08] ring-1 ring-learn/25' : 'bg-surface shadow-soft';
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      <CoachAvatar />
      <div className={cx('min-w-0 flex-1 rounded-2xl rounded-tl-md p-3.5 text-sm leading-relaxed', tone)}>
        {m.title && <div className="mb-1 font-medium">{m.title}</div>}
        <p className="whitespace-pre-line">{m.ai && <Sparkles size={12} className="mr-1 inline text-muted" />}<Terms>{m.text}</Terms></p>
      </div>
    </motion.div>
  );
}

function PieceCard({ fen, square }: { fen: string; square: Square }) {
  const info = inspectPiece(fen, square);
  if (!info) return null;
  const row = (dot: string, k: string, v: string) => (
    <div className="flex items-center gap-2 text-sm"><span className={`h-2 w-2 rounded-full ${dot}`} /><span className="w-24 text-muted">{k}</span><span className="font-mono text-xs">{v}</span></div>
  );
  return (
    <div className="rounded-2xl bg-surface p-3.5 shadow-soft">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium"><Crosshair size={14} aria-hidden="true" />{info.piece.color === 'w' ? 'White' : 'Black'} {pieceLabel(info.piece, square)}</div>
      <div className="space-y-1">
        {row('bg-bad', 'Attacks', info.attacking.join(', ') || '—')}
        {row('bg-defend', 'Defends', info.defending.join(', ') || '—')}
        {row('bg-good', 'Defended by', info.defendedBy.join(', ') || 'nobody')}
        {row('bg-learn', 'Attacked by', info.attackedBy.join(', ') || 'nobody')}
      </div>
      {info.hanging && <p className="mt-2 text-sm text-bad">This piece isn’t safe — it can be captured {info.hanging.reason === 'undefended' ? 'for free' : 'by a cheaper piece'}.</p>}
    </div>
  );
}

export interface CoachProps {
  records: PlyRecord[];
  status: 'idle' | 'analysing' | 'thinking' | 'waiting';
  onContinue: () => void;
  over: boolean;
  resultText: string;
  summary: GameSummary | null;
  savedId: string | null;
  extra: CoachMsg[];
  visual: boolean;
  onVisual: (v: boolean) => void;
  threatsOn: boolean;
  onThreats: () => void;
  onWhy: () => void;
  onBetter: (ply?: number) => void;
  onShowPly: (ply: number) => void;
  onAsk: (q: string) => void;
  asking: boolean;
  inspected: Square | null;
  fen: string;
  onNewGame: () => void;
  onReview: () => void;
}

export function Coach(p: CoachProps) {
  const [settings] = useSettings();
  const defaultDepth: Depth = settings.coachDetail === 'detailed' ? 'more' : 'quick';
  const [depths, setDepths] = useState<Record<number, Depth>>({});
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const reports = p.records.filter((r) => r.report).map((r) => r.report!);
  const lastMine = [...reports].reverse().find((r) => r.side === 'you');
  const lastPly = reports[reports.length - 1]?.ply;
  const latestPlies = new Set(reports.slice(-2).map((r) => r.ply));

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: settings.animations ? 'smooth' : 'auto', block: 'end' });
  }, [reports.length, p.extra.length, p.status, p.over, p.inspected, settings.animations]);

  const thread: React.ReactNode[] = [];
  const extrasAfter = (ply: number) => p.extra.filter((m) => m.afterPly === ply).forEach((m) => thread.push(<ExtraMessage key={`x${m.id}`} m={m} />));
  extrasAfter(0);
  for (const r of reports) {
    thread.push(
      <MoveMessage key={r.ply} r={r} latest={latestPlies.has(r.ply)} depth={depths[r.ply] ?? (r.ply === lastMine?.ply ? defaultDepth : 'quick')}
        setDepth={(d) => setDepths((x) => ({ ...x, [r.ply]: d }))} onShow={() => p.onShowPly(r.ply)} onBetter={() => p.onBetter(r.ply)} />,
    );
    extrasAfter(r.ply);
  }

  const bad = lastMine && ['inaccuracy', 'mistake', 'blunder'].includes(lastMine.verdict);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-line/70 px-4 py-3">
        <LogoMark size={30} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Coach</div>
          <div className="flex h-4 items-center gap-1.5 text-xs text-muted">
            {p.status === 'waiting' ? 'Take your time — press Continue when ready'
              : p.status === 'idle' ? (p.over ? 'Game over' : 'Watching your game')
              : <><ThinkingDots />{p.status === 'thinking' ? 'Opponent is thinking' : 'Analysing the move'}</>}
          </div>
        </div>
        <button onClick={() => p.onVisual(!p.visual)} aria-pressed={p.visual} title="Visual explanations on the board"
          className={cx('flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition', p.visual ? 'bg-ink text-bg' : 'bg-surface2 text-muted hover:text-ink')}>
          {p.visual ? <Eye size={14} /> : <EyeOff size={14} />} Visual
        </button>
      </div>

      <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {!reports.length && !p.extra.length && (
          <ExtraMessage m={{ id: -1, afterPly: 0, from: 'coach', title: 'Hi! I’m your coach.', text: 'Make your first move. You are White against a beginner-level opponent, and I’ll explain what your move attacks, what it defends and why it matters. Use New to change sides or level, or click any piece to see the squares it controls.' }} />
        )}
        {thread}
        {p.inspected && <PieceCard fen={p.fen} square={p.inspected} />}
        {p.status === 'analysing' && (
          <div className="flex gap-2.5"><CoachAvatar /><div className="rounded-2xl rounded-tl-md bg-surface px-3.5 py-3 shadow-soft"><ThinkingDots label="Coach is analysing" /></div></div>
        )}
        {p.asking && <div className="flex gap-2.5"><CoachAvatar /><div className="rounded-2xl rounded-tl-md bg-surface px-3.5 py-3 shadow-soft"><ThinkingDots /></div></div>}
        {p.over && (
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="rounded-2xl bg-ink p-4 text-bg">
            <div className="font-medium">{p.resultText}</div>
            {p.summary && <p className="mt-1 text-sm opacity-80">Accuracy {Math.round(p.summary.accuracy)}% · {p.summary.recommendation}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={p.onReview} disabled={!p.savedId} className="flex items-center gap-1.5 rounded-lg bg-lime px-3 py-1.5 text-sm font-medium text-[rgb(28,30,27)] disabled:opacity-50"><ScanSearch size={14} />Review game</button>
              <button onClick={p.onNewGame} className="flex items-center gap-1.5 rounded-lg bg-bg/15 px-3 py-1.5 text-sm font-medium"><RotateCcw size={14} />Play again</button>
              <a href="#/feedback" className="flex items-center gap-1.5 rounded-lg bg-bg/15 px-3 py-1.5 text-sm font-medium">Give feedback</a>
            </div>
          </motion.div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-line/70 p-3" data-tour="coach-actions">
        <AnimatePresence>
          {p.status === 'waiting' && (
            <motion.button initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onClick={p.onContinue}
              className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl bg-lime py-2.5 text-sm font-semibold text-[rgb(28,30,27)] transition hover:brightness-105">
              Continue — opponent’s turn <ChevronRight size={16} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
        <div className="mb-2 grid grid-cols-3 gap-1.5">
          <button onClick={p.onThreats} aria-pressed={p.threatsOn} className={cx('flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-medium transition', p.threatsOn ? 'bg-bad text-white' : 'bg-surface2/80 hover:bg-surface2')}>
            <ShieldAlert size={16} aria-hidden="true" />Show threats
          </button>
          <button onClick={p.onWhy} disabled={!lastMine} className="flex flex-col items-center gap-1 rounded-xl bg-surface2/80 px-2 py-2 text-center text-xs font-medium transition hover:bg-surface2 disabled:opacity-40">
            <HelpCircle size={16} aria-hidden="true" />{bad ? 'Why is this bad?' : 'Why is this good?'}
          </button>
          <button onClick={() => p.onBetter()} disabled={p.over} className="flex flex-col items-center gap-1 rounded-xl bg-surface2/80 px-2 py-2 text-center text-xs font-medium transition hover:bg-surface2 disabled:opacity-40">
            <Lightbulb size={16} aria-hidden="true" />Suggest a better move
          </button>
        </div>
        <div className="scroll-thin -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {QUICK_QUESTIONS.slice(1).map((q) => (
            <button key={q} onClick={() => p.onAsk(q)} className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs text-muted shadow-soft hover:text-ink">{q}</button>
          ))}
        </div>
        <form className="flex items-center gap-2 rounded-xl bg-surface p-1 pl-3 shadow-soft ring-1 ring-line/60 focus-within:ring-brand" onSubmit={(e) => { e.preventDefault(); if (input.trim()) { p.onAsk(input.trim()); setInput(''); } }}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask your coach about this position…" aria-label="Ask your coach"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-muted" />
          <button aria-label="Send" disabled={!input.trim() || p.asking} className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-bg transition disabled:opacity-30"><ArrowUp size={16} /></button>
        </form>
        {lastPly === undefined && <span className="sr-only">No moves yet</span>}
      </div>
    </div>
  );
}
