import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Chess, type Color, type Square } from 'chess.js';
import { Check, ChevronRight, Lightbulb, Play as PlayIcon, RotateCcw, Star, Swords, X } from 'lucide-react';
import { Board } from '../components/Board';
import { Legend } from '../components/bits';
import { LESSONS, START, TRACKS, lessonById, type Lesson, type Step, type Track } from '../learn/lessons';
import { checkMove, findTargets, solutions } from '../learn/goals';
import { completeLesson, loadProgress, nextLesson, starsFor } from '../learn/progress';
import { iconFor } from '../learn/icons';
import { computeFacts } from '../chess/analysis';
import { describeBrief, type Arrow, type Highlight } from '../coach/report';
import { getEngine } from '../engine/stockfish';
import { Button, LogoMark, ProgressBar, ProgressRing, cx } from '../ui/primitives';
import { XP } from '../lib/activity';

type Tone = 'ok' | 'bad' | 'info';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const parse = (uci: string) => ({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] });

/* ───────────────────────────── Lesson player ───────────────────────────── */

function StepView({ step, header, onMistake, onNext, isLast }: {
  step: Step; header: ReactNode; onMistake: () => void; onNext: () => void; isLast: boolean;
}) {
  const initialFen = ('fen' in step && step.fen) || START;
  const chess = useRef(new Chess(initialFen));
  const [fen, setFen] = useState(initialFen);
  const [solved, setSolved] = useState(step.kind === 'explain');
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: Tone; text: string } | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [animate, setAnimate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(0);
  const [marks, setMarks] = useState<Set<Square>>(new Set());
  const [wrongMarks, setWrongMarks] = useState<Square[]>([]);
  const [findTries, setFindTries] = useState(0);
  const [quizWrong, setQuizWrong] = useState<number[]>([]);
  const [lineIdx, setLineIdx] = useState(0);
  const [lineWrong, setLineWrong] = useState(0);
  const [userMoves, setUserMoves] = useState(0);
  const userColor: Color = step.kind === 'line' ? step.side : (initialFen.split(' ')[1] as Color);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const apply = (uci: string, anim: boolean) => {
    chess.current.move(parse(uci));
    setFen(chess.current.fen());
    setLastMove({ from: parse(uci).from, to: parse(uci).to });
    setAnimate(anim);
  };
  const mistake = (text: string) => {
    onMistake();
    setFeedback({ tone: 'bad', text });
  };
  const succeed = (text: string) => {
    setSolved(true);
    setFeedback({ tone: 'ok', text });
  };

  // Opening lines: the computer plays the other side
  useEffect(() => {
    if (step.kind !== 'line' || solved) return;
    if (lineIdx >= step.moves.length) return succeed(step.success);
    if (chess.current.turn() !== step.side) {
      const m = step.moves[lineIdx];
      setBusy(true);
      void sleep(650).then(() => {
        if (!alive.current) return;
        apply(m.uci, true);
        setFeedback({ tone: 'info', text: m.note });
        setBusy(false);
        setLineIdx((x) => x + 1);
      });
    }
  }, [lineIdx, step, solved]); // eslint-disable-line react-hooks/exhaustive-deps

  // Guided demonstrations: the learner steps through at their own pace
  const demoNext = () => {
    if (step.kind !== 'demo') return;
    const m = step.moves[lineIdx];
    if (!m) return;
    apply(m.uci, true);
    setFeedback({ tone: 'info', text: m.note });
    const n = lineIdx + 1;
    setLineIdx(n);
    if (n >= step.moves.length) setTimeout(() => alive.current && succeed(`${m.note}\n\n${step.success}`), 400);
  };
  const demoReplay = () => {
    chess.current = new Chess(initialFen);
    setFen(initialFen);
    setLastMove(null);
    setLineIdx(0);
    setFeedback(null);
  };

  const onMove = (from: Square, to: Square, promotion?: string) => {
    const uci = from + to + (promotion ?? '');
    if (step.kind === 'move') {
      const accepted = step.accept
        ? step.accept.some((a) => a === uci || (a.length === 4 && a === from + to))
        : checkMove(fen, uci, step.goals ?? ['any'], step.piece).ok;
      if (!accepted) {
        if (step.accept) {
          const f = computeFacts(fen, { from, to, promotion });
          mistake(`${f ? `${f.san} ${describeBrief(f, 'your')}, but` : 'That'} isn’t the move we’re practising here. Read the instruction again, or use a hint.`);
        } else mistake(checkMove(fen, uci, step.goals ?? ['any'], step.piece).feedback);
        return false;
      }
      apply(uci, false);
      succeed(step.success);
      return true;
    }
    if (step.kind === 'line') {
      const expected = step.moves[lineIdx];
      if (!expected || (expected.uci !== uci && expected.uci !== from + to)) {
        setLineWrong((w) => w + 1);
        if (lineWrong >= 1) setHint(2);
        mistake(lineWrong >= 1 ? 'Follow the gold arrow — that’s the main move in this opening.' : 'Playable, but not the main line of this opening. Think: centre and development.');
        return false;
      }
      apply(expected.uci, false);
      setHint(0);
      setLineWrong(0);
      setFeedback({ tone: 'info', text: expected.note });
      setLineIdx((x) => x + 1);
      return true;
    }
    if (step.kind === 'play') {
      try {
        apply(uci, false);
      } catch {
        return false;
      }
      const n = userMoves + 1;
      setUserMoves(n);
      const c = chess.current;
      if (step.goal === 'mate' && c.isCheckmate()) { succeed(step.success); return true; }
      if (step.goal === 'promote' && promotion) { succeed(step.success); return true; }
      if (c.isStalemate()) { lose('Stalemate! The king has no legal moves but isn’t in check — that’s a draw. Leave it an escape square until you can give check.'); return true; }
      if (c.isDraw()) { lose('The game ended in a draw. Try again!'); return true; }
      if (n >= step.maxMoves) { lose(`Out of moves — the goal was ${step.goal === 'mate' ? 'checkmate' : 'promotion'} within ${step.maxMoves}. Try again!`); return true; }
      void engineReply();
      return true;
    }
    return false;
  };

  const lose = (text: string) => {
    setFailed(true);
    mistake(text);
  };

  const engineReply = async () => {
    setBusy(true);
    try {
      const a = await getEngine().analyse(chess.current.fen(), { depth: 12, movetime: 700 });
      if (!alive.current || !a.bestMove) return;
      apply(a.bestMove, true);
      if (step.kind === 'play' && step.goal === 'promote' && !chess.current.board().flat().some((p) => p?.type === 'p' && p.color === userColor))
        lose('Your pawn was captured. Count the squares: can the enemy king catch it? Try again!');
    } catch {
      setFeedback({ tone: 'bad', text: 'The engine could not reply. Reload the page and try again.' });
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const reset = () => {
    chess.current = new Chess(initialFen);
    setFen(initialFen);
    setLastMove(null);
    setFailed(false);
    setUserMoves(0);
    setFeedback(null);
  };

  const hintMove = useMemo(() => {
    if (step.kind === 'move') return step.accept?.[0] ?? solutions(initialFen, step.goals ?? ['any'], step.piece)[0];
    if (step.kind === 'line') return step.moves[lineIdx]?.uci;
    return undefined;
  }, [step, initialFen, lineIdx]);
  const onHint = () => {
    if (hint === 1) onMistake();
    setHint((h) => Math.min(2, h + 1));
  };

  const targets = useMemo(() => (step.kind === 'find' ? findTargets(initialFen, step.target, step.square, step.color, step.squares) : []), [step, initialFen]);
  const toggleMark = (s: Square) => {
    if (solved) return;
    setWrongMarks([]);
    setMarks((m) => {
      const n = new Set(m);
      if (n.has(s)) n.delete(s);
      else n.add(s);
      return n;
    });
  };
  const checkFind = () => {
    if (step.kind !== 'find') return;
    const t = new Set(targets);
    const extra = [...marks].filter((s) => !t.has(s));
    const missing = targets.filter((s) => !marks.has(s));
    if (!extra.length && !missing.length) return succeed(step.success);
    setFindTries((x) => x + 1);
    setWrongMarks(extra);
    mistake(`${marks.size - extra.length} of ${targets.length} correct.${extra.length ? ` ${extra.length} marked square${extra.length > 1 ? 's are' : ' is'} wrong (red).` : ''}${missing.length ? ` ${missing.length} still missing.` : ''}`);
  };
  const revealFind = () => {
    setMarks(new Set(targets));
    setWrongMarks([]);
    setSolved(true);
    setFeedback({ tone: 'info', text: step.kind === 'find' ? step.success : '' });
  };

  const arrows: Arrow[] = [];
  const highlights: Highlight[] = [];
  if ((step.kind === 'explain' || step.kind === 'quiz') && step.arrows) arrows.push(...step.arrows);
  if ((step.kind === 'explain' || step.kind === 'quiz') && step.highlights) highlights.push(...step.highlights);
  if (step.kind === 'find') {
    if (step.square) highlights.push({ square: step.square, color: 'yellow' });
    marks.forEach((s) => highlights.push({ square: s, color: solved ? 'green' : 'blue' }));
    wrongMarks.forEach((s) => highlights.push({ square: s, color: 'red' }));
  }
  if (hintMove && hint > 0 && !solved) {
    highlights.push({ square: parse(hintMove).from, color: 'yellow' });
    if (hint === 2) arrows.push({ from: parse(hintMove).from, to: parse(hintMove).to, color: 'gold' });
  }

  const turn = chess.current.turn();
  const interactive = !solved && !busy && !failed && (step.kind === 'move' || ((step.kind === 'line' || step.kind === 'play') && turn === userColor));
  const kindLabel = { explain: 'Learn', find: 'Find the squares', move: 'Your move', quiz: 'Quick question', line: 'Opening practice', demo: 'Guided demonstration', play: 'Practice vs Stockfish' }[step.kind];

  return (
    <div className="md:grid md:h-screen md:grid-cols-[minmax(0,1fr)_400px]">
      <section className="flex flex-col items-center px-4 pb-6 pt-4 md:overflow-y-auto md:pt-8">
        <div className="w-full" style={{ maxWidth: 'min(100%, calc(100vh - 120px))' }}>
          <Board fen={fen} orientation={userColor} interactive={interactive} onMove={onMove}
            legalTargets={(s) => chess.current.moves({ square: s, verbose: true })}
            lastMove={lastMove} animateLast={animate} arrows={arrows} highlights={highlights}
            onSquareClick={step.kind === 'find' ? toggleMark : undefined} inspector={step.kind !== 'find'} />
          <Legend className="mt-3" />
        </div>
      </section>

      <aside className="flex min-h-0 flex-col border-line/70 md:h-screen md:border-l">
        <div className="px-5 pt-5">{header}</div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="eyebrow mb-2">{kindLabel}</div>
          <p className="whitespace-pre-line text-md leading-relaxed">{step.text}</p>

          {step.kind === 'quiz' && (
            <div className="mt-5 space-y-2">
              {step.options.map((o, i) => {
                const wrong = quizWrong.includes(i);
                const right = solved && o.correct;
                return (
                  <motion.button key={i} disabled={solved || wrong} whileTap={{ scale: 0.98 }}
                    onClick={() => (o.correct ? succeed(o.why) : (setQuizWrong((w) => [...w, i]), mistake(o.why)))}
                    className={cx('flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition',
                      right ? 'bg-good/10 ring-2 ring-good' : wrong ? 'bg-bad/10 text-muted line-through decoration-bad/40' : 'bg-surface shadow-soft hover:ring-2 hover:ring-brand/40')}>
                    <span className={cx('grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-semibold', right ? 'bg-good text-white' : 'bg-surface2')}>{right ? <Check size={14} /> : String.fromCharCode(65 + i)}</span>
                    {o.text}
                  </motion.button>
                );
              })}
            </div>
          )}

          {step.kind === 'play' && <p className="mt-3 text-sm text-muted">Your moves: <span className="tabular-nums">{userMoves} / {step.maxMoves}</span>{busy ? ' · Stockfish is thinking…' : ''}</p>}
          {step.kind === 'demo' && <p className="mt-3 text-sm text-muted">Move {Math.min(lineIdx, step.moves.length)} of {step.moves.length}</p>}

          <AnimatePresence mode="wait">
            {feedback?.text && feedback.tone === 'info' && (
              <motion.div key={feedback.text} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 flex gap-2.5">
                <LogoMark size={24} />
                <p className="whitespace-pre-line rounded-2xl rounded-tl-md bg-surface px-3.5 py-2.5 text-sm leading-relaxed shadow-soft">{feedback.text}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Duolingo-style feedback footer */}
        <motion.div layout className={cx('border-t px-5 py-4 transition-colors',
          feedback?.tone === 'ok' ? 'border-good/30 bg-good/10' : feedback?.tone === 'bad' ? 'border-bad/30 bg-bad/[0.08]' : 'border-line/70')}>
          <AnimatePresence mode="wait">
            {feedback && feedback.tone !== 'info' && (
              <motion.div key={feedback.text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-3 flex gap-2.5" role="status">
                <span className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-full', feedback.tone === 'ok' ? 'bg-good text-white' : 'bg-bad text-white')}>
                  {feedback.tone === 'ok' ? <Check size={15} strokeWidth={3} /> : <X size={15} strokeWidth={3} />}
                </span>
                <div className="min-w-0">
                  <div className={cx('text-sm font-semibold', feedback.tone === 'ok' ? 'text-good' : 'text-bad')}>{feedback.tone === 'ok' ? 'Correct!' : 'Not quite'}</div>
                  <p className="whitespace-pre-line text-sm leading-snug">{feedback.text}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex flex-wrap items-center gap-2">
            {step.kind === 'find' && !solved && (
              <>
                <Button variant="dark" onClick={checkFind} disabled={!marks.size}>Check</Button>
                <Button variant="ghost" onClick={() => { setMarks(new Set()); setWrongMarks([]); }}>Clear</Button>
                {findTries >= 2 && <Button variant="ghost" onClick={revealFind}>Show answer</Button>}
              </>
            )}
            {(step.kind === 'move' || step.kind === 'line') && !solved && hintMove && (
              <Button variant="ghost" icon={Lightbulb} onClick={onHint} disabled={hint >= 2}>{hint === 0 ? 'Hint' : 'Show the move'}</Button>
            )}
            {step.kind === 'demo' && !solved && (
              <>
                <Button variant="dark" iconRight={ChevronRight} onClick={demoNext}>{lineIdx === 0 ? 'Start' : 'Next move'}</Button>
                {lineIdx > 0 && <Button variant="ghost" icon={RotateCcw} onClick={demoReplay}>Replay</Button>}
              </>
            )}
            {step.kind === 'play' && (failed || userMoves > 0) && !solved && <Button variant="ghost" icon={RotateCcw} onClick={reset}>Restart</Button>}
            {solved && (
              <Button variant={feedback?.tone === 'ok' ? 'primary' : 'dark'} className="ml-auto min-w-[140px]" onClick={onNext} autoFocus>
                {isLast ? 'Finish lesson' : 'Continue'}
              </Button>
            )}
          </div>
        </motion.div>
      </aside>
    </div>
  );
}

function Celebration({ lesson, stars, mistakes, go }: { lesson: Lesson; stars: number; mistakes: number; go: (p: string) => void }) {
  const next = nextLesson(lesson.id);
  const Icon = iconFor(lesson.id);
  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
        <ProgressRing value={1} size={112} stroke={8}>
          <Icon size={40} strokeWidth={1.6} />
        </ProgressRing>
      </motion.div>
      <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="display mt-6 text-3xl">Lesson complete</motion.h1>
      <p className="mt-1 text-muted">{lesson.title}</p>
      <div className="mt-6 flex gap-2" aria-label={`${stars} of 3 stars`}>
        {[1, 2, 3].map((n) => (
          <motion.span key={n} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3 + 0.15 * n, type: 'spring', stiffness: 300, damping: 14 }}>
            <Star size={36} className={n <= stars ? 'fill-learn text-learn' : 'text-line'} />
          </motion.span>
        ))}
      </div>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} className="mt-5 flex gap-3 text-sm">
        <span className="rounded-full bg-lime px-3 py-1 font-semibold text-[rgb(28,30,27)]">+{XP.lesson} XP</span>
        <span className="rounded-full bg-surface2 px-3 py-1 text-muted">{mistakes === 0 ? 'Flawless' : `${mistakes} mistake${mistakes > 1 ? 's' : ''}`}</span>
      </motion.div>
      <div className="mt-8 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        {next && next.id !== lesson.id && <Button variant="primary" size="lg" iconRight={ChevronRight} onClick={() => go(`/learn/${next.id}`)}>Next: {next.title}</Button>}
        <Button size="lg" icon={Swords} onClick={() => go('/play')}>Practise in a game</Button>
      </div>
      <button onClick={() => go('/learn')} className="mt-4 text-sm text-muted hover:text-ink">Back to your journey</button>
    </div>
  );
}

export function LessonPage({ id, go }: { id: string; go: (p: string) => void }) {
  const lesson = lessonById(id);
  const [i, setI] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [finished, setFinished] = useState(false);
  useEffect(() => { setI(0); setMistakes(0); setFinished(false); }, [id]);

  if (!lesson) {
    return <div className="py-20 text-center"><p className="text-muted">Lesson not found.</p><Button className="mt-4" onClick={() => go('/learn')}>All lessons</Button></div>;
  }
  if (finished) return <Celebration lesson={lesson} stars={starsFor(mistakes)} mistakes={mistakes} go={go} />;

  const step = lesson.steps[i];
  const header = (
    <div className="flex items-center gap-3">
      <button onClick={() => go('/learn')} aria-label="Exit lesson" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface2 hover:text-ink"><X size={18} /></button>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
          <span className="truncate font-medium text-ink">{lesson.title}</span>
          <span className="tabular-nums">{i + 1}/{lesson.steps.length}</span>
        </div>
        <ProgressBar value={(i + 1) / lesson.steps.length} tone="lime" label="Lesson progress" />
      </div>
    </div>
  );

  return (
    <StepView key={`${lesson.id}-${i}`} step={step} header={header} isLast={i === lesson.steps.length - 1}
      onMistake={() => setMistakes((m) => m + 1)}
      onNext={() => {
        if (i < lesson.steps.length - 1) setI(i + 1);
        else {
          completeLesson(lesson.id, starsFor(mistakes));
          setFinished(true);
        }
      }} />
  );
}

/* ───────────────────────────── Learning journey ───────────────────────────── */

const OFFSETS = [0, 56, 84, 56, 0, -56, -84, -56];
const UNIT_STYLE: Record<Track, string> = {
  beginner: 'bg-brand text-brand-ink',
  intermediate: 'bg-ink text-bg',
  advanced: 'bg-[rgb(var(--learn))] text-[rgb(28,30,27)]',
};

export function LearnPage({ go }: { go: (p: string) => void }) {
  const done = loadProgress();
  const next = nextLesson();
  const completed = LESSONS.filter((l) => done[l.id]).length;
  const stars = LESSONS.reduce((s, l) => s + (done[l.id]?.stars ?? 0), 0);
  let index = 0;

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div>
        <h1 className="display text-3xl">Your learning journey</h1>
        <p className="mt-1 text-muted">Short interactive lessons. Every answer is checked on a real board, so any correct solution counts.</p>

        {(Object.keys(TRACKS) as Track[]).map((track, u) => {
          const ls = LESSONS.filter((l) => l.track === track);
          const n = ls.filter((l) => done[l.id]).length;
          return (
            <section key={track} className="mt-10" aria-label={`${TRACKS[track].title} unit`}>
              <div className={cx('flex items-center justify-between gap-4 rounded-2xl px-5 py-4', UNIT_STYLE[track])}>
                <div>
                  <div className="text-xs font-medium uppercase tracking-[0.08em] opacity-75">Unit {u + 1}</div>
                  <div className="text-lg font-semibold">{TRACKS[track].title}</div>
                  <div className="text-sm opacity-80">{TRACKS[track].blurb}</div>
                </div>
                <div className="shrink-0 text-right text-sm font-medium tabular-nums">{n}/{ls.length}</div>
              </div>
              <ol className="mt-8 flex flex-col items-center gap-7">
                {ls.map((l) => {
                  const off = OFFSETS[index++ % OFFSETS.length];
                  const r = done[l.id];
                  const current = next?.id === l.id;
                  const Icon = iconFor(l.id);
                  return (
                    <li key={l.id} className="flex flex-col items-center" style={{ transform: `translateX(${off}px)` }}>
                      <div className="relative">
                        {current && (
                          <motion.div initial={{ y: 4, opacity: 0 }} animate={{ y: [0, -4, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 2 } }}
                            className="absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-surface px-3 py-1.5 text-xs font-semibold shadow-lift">
                            {r ? 'Practise again' : 'Start here'}
                            <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-surface" />
                          </motion.div>
                        )}
                        {current && <motion.span className="absolute inset-0 rounded-full bg-lime" animate={{ scale: [1, 1.25], opacity: [0.6, 0] }} transition={{ repeat: Infinity, duration: 1.8 }} />}
                        <motion.button
                          whileHover={{ y: -2 }} whileTap={{ scale: 0.94 }} onClick={() => go(`/learn/${l.id}`)}
                          aria-label={`${l.title}${r ? `, completed with ${r.stars} stars` : current ? ', next lesson' : ''}`}
                          className={cx('relative grid h-[72px] w-[72px] place-items-center rounded-full shadow-[0_5px_0_0_rgb(0_0_0/0.12)] transition-colors',
                            r ? 'bg-brand text-brand-ink' : current ? 'bg-lime text-[rgb(28,30,27)]' : 'bg-surface2 text-muted hover:text-ink')}>
                          <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
                        </motion.button>
                      </div>
                      <div className="mt-2 max-w-[150px] text-center text-sm font-medium leading-tight">{l.title}</div>
                      {r ? (
                        <div className="mt-0.5 flex">{[1, 2, 3].map((s) => <Star key={s} size={12} className={s <= r.stars ? 'fill-learn text-learn' : 'text-line'} />)}</div>
                      ) : <div className="mt-0.5 text-xs text-muted">{l.steps.length} steps</div>}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        {next && (
          <div className="surface p-5">
            <div className="eyebrow">Up next</div>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-lime text-[rgb(28,30,27)]">{(() => { const I = iconFor(next.id); return <I size={20} />; })()}</span>
              <div className="min-w-0">
                <div className="font-medium">{next.title}</div>
                <div className="text-sm text-muted">{next.blurb}</div>
              </div>
            </div>
            <Button variant="primary" className="mt-4 w-full" icon={PlayIcon} onClick={() => go(`/learn/${next.id}`)}>{completed ? 'Continue' : 'Start learning'}</Button>
          </div>
        )}
        <div className="surface p-5">
          <div className="flex items-baseline justify-between">
            <div className="eyebrow">Progress</div>
            <div className="flex items-center gap-1 text-sm font-medium"><Star size={14} className="fill-learn text-learn" />{stars}<span className="text-muted">/{LESSONS.length * 3}</span></div>
          </div>
          <div className="mt-4 space-y-4">
            {(Object.keys(TRACKS) as Track[]).map((t) => {
              const ls = LESSONS.filter((l) => l.track === t);
              const n = ls.filter((l) => done[l.id]).length;
              return (
                <div key={t}>
                  <div className="mb-1.5 flex justify-between text-sm"><span>{TRACKS[t].title}</span><span className="tabular-nums text-muted">{n}/{ls.length}</span></div>
                  <ProgressBar value={n / ls.length} label={`${TRACKS[t].title} progress`} />
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-2xl bg-surface2/70 p-5 text-sm text-muted">
          <span className="font-medium text-ink">Tip:</span> replay any lesson to earn three stars, then put it into practice in a game — your coach will spot the same ideas.
        </div>
      </aside>
    </div>
  );
}
