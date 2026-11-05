import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Chess, type Square } from 'chess.js';
import { Check, ChevronRight, Flame, Lightbulb, Puzzle as PuzzleIcon, Swords, X } from 'lucide-react';
import { Board } from '../components/Board';
import { Legend } from '../components/bits';
import { checkMove, solutions } from '../learn/goals';
import { gamePuzzles, loadPuzzleLog, logPuzzle, tacticPuzzles, type Puzzle } from '../learn/puzzles';
import { computeFacts } from '../chess/analysis';
import { describeBrief, type Arrow, type Highlight } from '../coach/report';
import { getEngine, winPct } from '../engine/stockfish';
import { Badge, Button, EmptyState, LogoMark, Segmented, ThinkingDots, cx } from '../ui/primitives';

type Source = 'my-games' | 'tactics';

export function PuzzlesPage({ go }: { go: (p: string) => void }) {
  const mine = useMemo(() => gamePuzzles(), []);
  const tactics = useMemo(() => tacticPuzzles(solutions), []);
  const [source, setSource] = useState<Source>(mine.length ? 'my-games' : 'tactics');
  const [log, setLog] = useState(loadPuzzleLog());
  const pool = source === 'my-games' ? mine : tactics;
  const ordered = useMemo(() => [...pool.filter((p) => !log[p.id]), ...pool.filter((p) => log[p.id])], [pool]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [run, setRun] = useState(0);
  const puzzle = ordered[idx % Math.max(1, ordered.length)];
  const solvedCount = pool.filter((p) => log[p.id]).length;

  return (
    <div className="md:grid md:h-screen md:grid-cols-[minmax(0,1fr)_380px]">
      <div className="px-4 pt-6 md:hidden"><h1 className="display text-3xl">Puzzles</h1></div>
      {puzzle ? (
        <PuzzleView key={`${puzzle.id}-${source}`} puzzle={puzzle} run={run}
          header={
            <div>
              <div className="hidden items-baseline justify-between md:flex">
                <h1 className="display text-2xl">Puzzles</h1>
                <span className="flex items-center gap-1 text-sm font-medium"><Flame size={14} className="text-learn" />{run} streak</span>
              </div>
              <div className="mt-3"><Segmented label="Puzzle source" size="sm" value={source} onChange={(v) => { setSource(v); setIdx(0); }} options={[
                { value: 'my-games', label: `From my games (${mine.length})` }, { value: 'tactics', label: `Tactics (${tactics.length})` },
              ]} /></div>
              <div className="mt-2 text-xs text-muted">{solvedCount}/{pool.length} solved</div>
            </div>
          }
          onSolved={(firstTry) => { logPuzzle(puzzle.id, firstTry); setLog(loadPuzzleLog()); setRun((r) => (firstTry ? r + 1 : 0)); }}
          onNext={() => setIdx((i) => i + 1)}
        />
      ) : (
        <div className="md:col-span-2">
          <div className="mx-auto max-w-lg px-4 py-8">
            <Segmented label="Puzzle source" size="sm" value={source} onChange={setSource} options={[{ value: 'my-games', label: 'From my games' }, { value: 'tactics', label: 'Tactics' }]} />
          </div>
          <EmptyState icon={PuzzleIcon} title="No puzzles from your games yet"
            body="When you make a mistake in a game, that exact position becomes a puzzle here so you can find the better move. Play a game, or try the tactics set meanwhile."
            action={<div className="flex gap-2"><Button variant="primary" icon={Swords} onClick={() => go('/play')}>Play a game</Button><Button onClick={() => setSource('tactics')}>Tactics puzzles</Button></div>} />
        </div>
      )}
    </div>
  );
}

function PuzzleView({ puzzle, header, onSolved, onNext, run }: { puzzle: Puzzle; header: React.ReactNode; onSolved: (firstTry: boolean) => void; onNext: () => void; run: number }) {
  const chess = useRef(new Chess(puzzle.fen));
  const [fen, setFen] = useState(puzzle.fen);
  const [state, setState] = useState<'solving' | 'checking' | 'solved'>('solving');
  const [tries, setTries] = useState(0);
  const [hint, setHint] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const side = puzzle.fen.split(' ')[1] as 'w' | 'b';

  const accept = (uci: string, text: string) => {
    chess.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    setFen(chess.current.fen());
    setLastMove({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square });
    setState('solved');
    setFeedback({ ok: true, text });
    onSolved(tries === 0 && hint < 2);
  };
  const reject = (text: string) => {
    setTries((t) => t + 1);
    setFeedback({ ok: false, text });
    setState('solving');
  };

  const onMove = (from: Square, to: Square, promotion?: string) => {
    if (state !== 'solving') return false;
    const uci = from + to + (promotion ?? '');
    const f = computeFacts(puzzle.fen, { from, to, promotion });
    if (!f) return false;
    if (puzzle.goals) {
      const r = checkMove(puzzle.fen, uci, puzzle.goals, puzzle.piece);
      if (r.ok) accept(uci, `${f.san}! It ${describeBrief(f, 'your')}.`);
      else reject(r.feedback);
      return r.ok;
    }
    // From your games: the engine decides whether your move is as good as the best one.
    if (uci === puzzle.solution || from + to === puzzle.solution.slice(0, 4)) {
      accept(uci, `${f.san} is the best move — it ${describeBrief(f, 'your')}.`);
      return true;
    }
    setState('checking');
    void (async () => {
      try {
        const engine = getEngine();
        const best = await engine.analyse(puzzle.fen, { depth: 12, movetime: 800 });
        const after = new Chess(puzzle.fen);
        after.move({ from, to, promotion });
        const yours = after.isCheckmate() ? null : await engine.analyse(after.fen(), { depth: 12, movetime: 800 });
        const s = side === 'w' ? 1 : -1;
        const bestWp = winPct(s * (best.lines[0]?.cp ?? 0));
        const yourWp = after.isCheckmate() ? 100 : winPct(s * (yours?.lines[0]?.cp ?? 0));
        if (bestWp - yourWp < 4) accept(uci, `${f.san} works just as well — it ${describeBrief(f, 'your')}.`);
        else reject(`${f.san} ${describeBrief(f, 'your')}, but it isn’t the strongest: your winning chances would be about ${Math.round(yourWp)}% instead of ${Math.round(bestWp)}%. Look for checks, captures and threats.`);
      } catch {
        reject('The engine is unavailable right now — try the hint to see the solution.');
      }
    })();
    return false;
  };

  const arrows: Arrow[] = [];
  const highlights: Highlight[] = [];
  const from = puzzle.solution.slice(0, 2) as Square, to = puzzle.solution.slice(2, 4) as Square;
  if (hint >= 1 && state !== 'solved') highlights.push({ square: from, color: 'yellow' });
  if (hint >= 2 && state !== 'solved') arrows.push({ from, to, color: 'gold' });

  return (
    <>
      <section className="flex flex-col items-center px-4 pb-6 pt-4 md:overflow-y-auto md:pt-8">
        <div className="w-full" style={{ maxWidth: 'min(100%, calc(100vh - 120px))' }}>
          <Board fen={fen} orientation={side} interactive={state === 'solving'} onMove={onMove}
            legalTargets={(s) => chess.current.moves({ square: s, verbose: true })} lastMove={lastMove} animateLast arrows={arrows} highlights={highlights} inspector />
          <Legend className="mt-3" />
        </div>
      </section>
      <aside className="flex min-h-0 flex-col border-line/70 md:h-screen md:border-l">
        <div className="px-5 pt-6">{header}</div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={puzzle.source === 'my-games' ? 'bad' : 'brand'}>{puzzle.theme}</Badge>
            <span className="text-xs text-muted">{side === 'w' ? 'White' : 'Black'} to move</span>
          </div>
          <p className="mt-3 text-md font-medium leading-snug">{puzzle.prompt}</p>
          {puzzle.context && <p className="mt-1 text-sm text-muted">{puzzle.context}</p>}
          {state === 'checking' && <div className="mt-5 flex items-center gap-2 text-sm text-muted"><ThinkingDots /> Checking your move with Stockfish…</div>}
          <AnimatePresence mode="wait">
            {feedback && (
              <motion.div key={feedback.text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className={cx('mt-5 flex gap-3 rounded-2xl p-4 text-sm', feedback.ok ? 'bg-good/10' : 'bg-bad/[0.08]')} role="status">
                <span className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-full text-white', feedback.ok ? 'bg-good' : 'bg-bad')}>{feedback.ok ? <Check size={15} strokeWidth={3} /> : <X size={15} strokeWidth={3} />}</span>
                <div><div className={cx('font-semibold', feedback.ok ? 'text-good' : 'text-bad')}>{feedback.ok ? (tries === 0 && hint < 2 ? 'Solved on the first try!' : 'Solved!') : 'Not quite'}</div><p className="mt-0.5 leading-snug">{feedback.text}</p></div>
              </motion.div>
            )}
          </AnimatePresence>
          {state === 'solved' && run > 1 && <p className="mt-3 flex items-center gap-1.5 text-sm text-learn"><Flame size={14} />{run} in a row!</p>}
          {state !== 'solved' && !feedback && (
            <div className="mt-6 flex gap-2.5 text-sm text-muted"><LogoMark size={22} /><span>Tip: check every capture, check and threat before you decide.</span></div>
          )}
        </div>
        <div className="flex gap-2 border-t border-line/70 px-5 py-4">
          {state !== 'solved' ? (
            <>
              <Button variant="ghost" icon={Lightbulb} onClick={() => setHint((h) => Math.min(2, h + 1))} disabled={hint >= 2 || state === 'checking'}>{hint === 0 ? 'Hint' : 'Show move'}</Button>
              <Button variant="ghost" className="ml-auto" onClick={onNext}>Skip</Button>
            </>
          ) : (
            <Button variant="primary" className="ml-auto" iconRight={ChevronRight} onClick={onNext} autoFocus>Next puzzle</Button>
          )}
        </div>
      </aside>
    </>
  );
}
