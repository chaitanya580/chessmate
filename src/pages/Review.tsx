import { useEffect, useState } from 'react';
import type { Square } from 'chess.js';
import { ArrowLeft, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Lightbulb, MessageCircle, Puzzle, Shield, Swords, TriangleAlert, Zap } from 'lucide-react';
import { Board } from '../components/Board';
import { EvalBar, EvalGraph, Legend, MoveStrip, VERDICT, VerdictBadge } from '../components/bits';
import { getGame } from '../game/storage';
import { LEVELS } from '../coach/bot';
import type { Verdict } from 'chess-move-explainer';
import { shapeReport, winChanceSentence } from '../coach/insights';
import { LESSON_FOR_TAG, lessonById } from '../learn/lessons';
import { Button, EmptyState, IconButton, LogoMark, ProgressRing, cx } from '../ui/primitives';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function ReviewPage({ id, go }: { id: string; go: (p: string) => void }) {
  const game = getGame(id);
  const [ply, setPly] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!game) return;
      if (e.key === 'ArrowRight') setPly((p) => Math.min(game.plies.length, p + 1));
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game]);

  if (!game) return <EmptyState icon={TriangleAlert} title="Game not found" body="It may have been removed from this device." action={<Button onClick={() => go('/analysis')}>All games</Button>} />;

  const s = game.summary;
  const cur = ply ? game.plies[ply - 1] : null;
  const fen = cur ? cur.fenAfter : game.plies[0]?.fenBefore ?? START;
  const rep = cur?.report;
  const shaped = rep ? shapeReport(rep) : null;
  const verdicts: Verdict[] = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];
  const lesson = s.focusTag && LESSON_FOR_TAG[s.focusTag] ? lessonById(LESSON_FOR_TAG[s.focusTag]) : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">
      <button onClick={() => go('/analysis')} className="mb-4 flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} />All games</button>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl">{game.resultText}</h1>
          <p className="mt-1 text-sm text-muted">{new Date(game.date).toLocaleString()} · vs {LEVELS[game.level].label} · you played {game.userColor === 'w' ? 'White' : 'Black'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" icon={MessageCircle} onClick={() => go('/feedback')}>Give feedback</Button>
          <Button variant="primary" icon={Swords} onClick={() => go('/play')}>Play again</Button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="mx-auto w-full" style={{ maxWidth: 'min(100%, calc(100vh - 170px))' }}>
          <div className="flex gap-2.5">
            <EvalBar cp={rep?.evalAfter ?? 0} mate={rep?.mateAfter ?? null} orientation={game.userColor} />
            <div className="min-w-0 flex-1">
              <Board fen={fen} orientation={game.userColor} interactive={false}
                lastMove={cur ? { from: cur.uci.slice(0, 2) as Square, to: cur.uci.slice(2, 4) as Square } : null}
                animateLast arrows={rep?.arrows} highlights={rep?.highlights} inspector />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1 rounded-2xl bg-surface p-1.5 shadow-soft">
            <IconButton icon={ChevronFirst} label="First position" onClick={() => setPly(0)} />
            <IconButton icon={ChevronLeft} label="Previous move" onClick={() => setPly((p) => Math.max(0, p - 1))} />
            <IconButton icon={ChevronRight} label="Next move" onClick={() => setPly((p) => Math.min(game.plies.length, p + 1))} />
            <IconButton icon={ChevronLast} label="Last position" onClick={() => setPly(game.plies.length)} />
            <div className="mx-1 h-5 w-px bg-line" />
            <div className="min-w-0 flex-1"><MoveStrip moves={game.plies.map((p, i) => ({ ply: i + 1, san: p.san, report: p.report }))} current={ply || null} onPick={setPly} /></div>
          </div>
          <Legend className="mt-3" />
          <div className="mt-6">
            <div className="mb-2 flex items-baseline justify-between text-sm"><span className="font-medium">Advantage over the game</span><span className="text-xs text-muted">Light = White ahead · click to jump · ← → keys</span></div>
            <EvalGraph series={s.evalSeries} current={ply} onPick={setPly} />
          </div>
        </div>

        <div className="space-y-8">
          {rep && shaped ? (
            <div className="flex gap-2.5">
              <LogoMark size={26} />
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-surface p-4 shadow-soft">
                <div className="mb-1.5 flex items-center gap-2"><span className="font-mono text-xs text-muted">{Math.ceil(rep.ply / 2)}{rep.color === 'w' ? '.' : '…'} {rep.san}</span><VerdictBadge v={rep.verdict} /></div>
                <p className="font-medium">{rep.llmText ?? shaped.line}</p>
                {shaped.warnings.map((w) => <p key={w} className="mt-2 rounded-xl bg-bad/10 px-3 py-2 text-sm text-bad">{w}</p>)}
                <div className="mt-3 space-y-2 text-sm">
                  {shaped.attacking && <p className="flex gap-2"><Swords size={15} className="mt-0.5 shrink-0 text-good" />{shaped.attacking}</p>}
                  {shaped.defending && <p className="flex gap-2"><Shield size={15} className="mt-0.5 shrink-0 text-defend" />{shaped.defending}</p>}
                  {shaped.strategy && <p className="flex gap-2"><Lightbulb size={15} className="mt-0.5 shrink-0 text-learn" />{shaped.strategy}</p>}
                  <p className="text-muted">{winChanceSentence(rep)}</p>
                  {rep.better && <p><span className="font-medium text-learn">Better: {rep.better.san}</span> — it {rep.better.why}.</p>}
                </div>
              </div>
            </div>
          ) : (
            <p className="rounded-2xl bg-surface2/70 p-4 text-sm text-muted">Step through the game with the arrows to read the coach’s comment on every move.</p>
          )}

          <section>
            <div className="flex items-center gap-6">
              <ProgressRing value={s.accuracy / 100} size={84} stroke={8} tone="brand" label={`Your accuracy ${Math.round(s.accuracy)}%`}><span className="text-lg font-semibold tabular-nums">{Math.round(s.accuracy)}</span></ProgressRing>
              <div>
                <div className="text-sm font-medium">Your accuracy</div>
                <div className="text-sm text-muted">Opponent: {Math.round(s.opponentAccuracy)}% · {s.totalMoves} moves</div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-6 gap-1 text-center">
              {verdicts.map((v) => (
                <div key={v} className="rounded-lg bg-surface2/60 py-2">
                  <div className={cx('text-base font-semibold tabular-nums', s.counts[v] ? '' : 'text-muted')}>{s.counts[v]}</div>
                  <div className="text-[10px] leading-tight text-muted">{VERDICT[v].label}</div>
                </div>
              ))}
            </div>
          </section>

          {s.turningPoint && (
            <button onClick={() => setPly(s.turningPoint!.ply)} className="flex w-full gap-3 rounded-2xl bg-learn/10 p-4 text-left text-sm transition hover:bg-learn/15">
              <Zap size={18} className="mt-0.5 shrink-0 text-learn" aria-hidden="true" />
              <span><span className="block font-medium">Turning point</span>{s.turningPoint.text}</span>
            </button>
          )}

          <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <h2 className="mb-2 text-sm font-semibold text-good">What went well</h2>
              <ul className="space-y-1.5 text-sm">{s.strengths.map((t) => <li key={t} className="flex gap-2"><span className="text-good">✓</span>{t}</li>)}</ul>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-semibold text-bad">What to work on</h2>
              <ul className="space-y-1.5 text-sm">{s.improvements.map((t) => <li key={t} className="flex gap-2"><span className="text-bad">•</span>{t}</li>)}</ul>
            </div>
          </section>

          <section className="rounded-2xl bg-ink p-5 text-bg">
            <div className="text-xs font-medium uppercase tracking-[0.08em] opacity-70">Coach’s recommendation</div>
            <p className="mt-2 text-sm leading-relaxed">{s.recommendation}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {lesson && <button onClick={() => go(`/learn/${lesson.id}`)} className="rounded-lg bg-lime px-3 py-1.5 text-sm font-medium text-[rgb(28,30,27)]">Lesson: {lesson.title}</button>}
              {s.missed.length > 0 && <button onClick={() => go('/puzzles')} className="flex items-center gap-1.5 rounded-lg bg-bg/15 px-3 py-1.5 text-sm font-medium"><Puzzle size={14} />Practise your mistakes</button>}
            </div>
          </section>

          {s.missed.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold">Missed opportunities</h2>
              <ul className="space-y-1 text-sm">
                {s.missed.map((m) => (
                  <li key={m.ply}><button className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-surface" onClick={() => setPly(m.ply)}>
                    Move {Math.ceil(m.ply / 2)}: <span className="font-mono">{m.san}</span> → <span className="font-mono font-medium text-learn">{m.better}</span> <span className="text-muted">({m.why})</span>
                  </button></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
