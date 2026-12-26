import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Chess, type Color, type Square } from 'chess.js';
import { ArrowUpDown, ChevronRight, ChevronUp, CircleHelp, Flag, Lightbulb, Plus, RotateCcw, ShieldAlert, Undo2, X } from 'lucide-react';
import { Board } from '../components/Board';
import { Coach, type CoachMsg } from '../components/Coach';
import { EvalBar, Legend, MoveStrip, PlayerBar, VerdictBadge, capValue, capturedBy } from '../components/bits';
import { LEVELS, type Level } from '../coach/bot';
import { describeBrief, boardFromFen, computeFacts, label, type Arrow, type Highlight } from 'chess-move-explainer';
import { shapeReport, winChanceSentence } from '../coach/insights';
import { QUICK_QUESTIONS, answerQuick, buildAIContext, threatsAgainst } from '../coach/questions';
import { askCoachAI } from '../coach/llm';
import type { GameApi } from '../game/useGame';
import { getEngine } from '../engine/stockfish';
import { Button, IconButton, Modal, Segmented, cx } from '../ui/primitives';
import { useSettings } from '../lib/settings';
import { moveRisk } from '../coach/safety';
import { replyText } from '../coach/plain';
import { Tour, tourSeen, type TourStep } from '../components/Tour';

const PLAY_TOUR: TourStep[] = [
  { target: 'board', title: 'This is your board', body: 'Drag or click to move. With the keyboard, Tab to the board, use the arrows and press Enter to pick up and drop a piece. Escape cancels. Grey dots show legal moves. Red dots warn of danger.' },
  { target: 'board', title: 'Click any piece to explore', body: 'Red rings show what that piece attacks, blue rings what it protects. It works for your opponent’s pieces too.' },
  { target: 'coach', title: 'Meet your coach', body: 'After every move, the coach explains in plain words what it did. Hover over dotted words like “fork” or “pin” to see what they mean.' },
  { target: 'coach-actions', title: 'Stuck? Ask for help', body: '“Show threats” reveals what your opponent is aiming at. “Suggest a better move” shows a strong idea. You can also type any question.' },
  { target: 'toolbar', title: 'Mistakes are welcome here', body: 'This is learning mode: Undo takes back any move, and the computer waits for you to press Continue before it replies. Have fun!' },
];

export function NewGameDialog({ open, onStart, onClose, canClose }: { open: boolean; onStart: (c: Color, l: Level) => void; onClose: () => void; canClose: boolean }) {
  const [color, setColor] = useState<'w' | 'r' | 'b'>('w');
  const [level, setLevel] = useState<Level>('beginner');
  return (
    <Modal open={open} onClose={() => canClose && onClose()} label="New game" className="max-w-lg">
      <h2 className="text-lg font-semibold">New game</h2>
      <p className="mt-1 text-sm text-muted">Play the computer while your coach explains every move.</p>
      <div className="mt-5 text-sm font-medium">Play as</div>
      <div className="mt-2"><Segmented label="Play as" value={color} onChange={setColor} options={[{ value: 'w', label: 'White' }, { value: 'r', label: 'Random' }, { value: 'b', label: 'Black' }]} /></div>
      <div className="mt-5 text-sm font-medium">Opponent</div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(Object.keys(LEVELS) as Level[]).map((l) => (
          <button key={l} onClick={() => setLevel(l)} aria-pressed={level === l}
            className={cx('rounded-xl p-3 text-left transition', level === l ? 'bg-surface shadow-soft ring-2 ring-brand' : 'bg-surface2/70 hover:bg-surface2')}>
            <div className="flex items-baseline justify-between text-sm font-medium">{LEVELS[l].label}<span className="font-mono text-xs text-muted">{LEVELS[l].elo}</span></div>
            <div className="text-xs text-muted">{LEVELS[l].blurb}</div>
          </button>
        ))}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        {canClose && <Button variant="ghost" onClick={onClose}>Cancel</Button>}
        <Button variant="primary" onClick={() => onStart(color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color, level)}>Start game</Button>
      </div>
    </Modal>
  );
}

interface Preview { fen: string; arrows: Arrow[]; highlights: Highlight[]; label: string; lastMove?: { from: Square; to: Square } }

export function PlayPage({ game, aiAvailable, go }: { game: GameApi; aiAvailable: boolean; go: (path: string) => void }) {
  const [settings] = useSettings();
  const [orientation, setOrientation] = useState<Color>(game.userColor);
  const [focusPly, setFocusPly] = useState<number | null>(null);
  const [inspected, setInspected] = useState<Square | null>(null);
  const [visual, setVisual] = useState(settings.coachArrows);
  const [threats, setThreats] = useState<{ arrows: Arrow[]; highlights: Highlight[] } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [hint, setHint] = useState<{ uci: string; stage: 1 | 2 } | null>(null);
  const [dialog, setDialog] = useState(game.gameKey === 0);
  const [extra, setExtra] = useState<CoachMsg[]>([]);
  const [asking, setAsking] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [engine, setEngine] = useState<'loading' | 'ready' | 'error'>('loading');
  const msgId = useRef(0);
  const [risk, setRisk] = useState<{ from: Square; to: Square; promo?: string; byDrag?: boolean; text: string } | null>(null);
  const boardArea = useRef<HTMLDivElement>(null);
  const closeRisk = () => {
    setRisk(null);
    boardArea.current?.querySelector<HTMLElement>('[role="grid"]')?.focus();
  };
  const [tour, setTour] = useState(false);
  useEffect(() => { if (!dialog && !tourSeen('play')) setTour(true); }, [dialog]);

  useEffect(() => {
    getEngine().analyse(new Chess().fen(), { depth: 1, movetime: 50 }).then(() => setEngine('ready')).catch(() => setEngine('error'));
  }, []);
  useEffect(() => {
    setOrientation(game.userColor);
    setExtra([]);
  }, [game.userColor, game.gameKey]);
  useEffect(() => {
    setFocusPly(null);
    setHint(null);
    setThreats(null);
    setPreview(null);
    setRisk(null);
  }, [game.records.length, game.gameKey]);

  const records = game.records;
  const lastPly = records.length;
  const previousPly = useRef(lastPly);
  const [reply, setReply] = useState('');
  useEffect(() => {
    setReply(replyText(records.at(-1), previousPly.current));
    previousPly.current = lastPly;
  }, [records, lastPly]);

  const viewPly = focusPly && focusPly < lastPly ? focusPly : lastPly;
  const viewing = viewPly !== lastPly || !!preview;
  const viewRec = viewPly ? records[viewPly - 1] : null;
  const fen = preview?.fen ?? (viewPly !== lastPly && viewRec ? viewRec.fenAfter : game.fen);
  const report = viewRec?.report;
  const yourTurn = !game.over && !viewing && game.turn === game.userColor && game.status !== 'thinking';
  useEffect(() => {
    if (game.status !== 'waiting' || dialog || tour || viewing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target === document.body || e.target === boardArea.current?.querySelector('[role="grid"]')) game.continueBot();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, dialog, tour, viewing]);
  const opp: Color = game.userColor === 'w' ? 'b' : 'w';

  const say = (m: Omit<CoachMsg, 'id' | 'afterPly'>) => setExtra((x) => [...x, { ...m, id: ++msgId.current, afterPly: records.length }]);

  // ---- Board decorations ----
  const arrows: Arrow[] = [];
  const highlights: Highlight[] = [];
  if (preview) {
    arrows.push(...preview.arrows);
    highlights.push(...preview.highlights);
  } else if (hint && !viewing) {
    highlights.push({ square: hint.uci.slice(0, 2) as Square, color: 'yellow' });
    if (hint.stage === 2) arrows.push({ from: hint.uci.slice(0, 2) as Square, to: hint.uci.slice(2, 4) as Square, color: 'gold' });
  } else if (threats && !viewing) {
    arrows.push(...threats.arrows);
    highlights.push(...threats.highlights);
  } else if (visual && report) {
    arrows.push(...report.arrows);
    highlights.push(...report.highlights);
  }

  const yourCaps = capturedBy(records.slice(0, viewPly), game.userColor);
  const theirCaps = capturedBy(records.slice(0, viewPly), opp);
  const diff = capValue(yourCaps) - capValue(theirCaps);
  const turn = new Chess(fen).turn();
  const lastMine = [...records].reverse().find((r) => r.side === 'you' && r.report)?.report;

  const askCtx = useMemo(() => ({
    fen: game.fen,
    userColor: game.userColor,
    analysis: game.getAnalysis(game.fen),
    lastMine,
    lastTheirs: [...records].reverse().find((r) => r.side === 'opponent' && r.report)?.report,
  }), [game.fen, records.length, game.userColor, game.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Coach actions ----
  const onThreats = async () => {
    if (threats) return setThreats(null);
    setPreview(null);
    setHint(null);
    const b = boardFromFen(game.fen);
    const hang = threatsAgainst(game.fen, game.userColor);
    const tArrows: Arrow[] = hang.slice(0, 3).map((h) => ({ from: h.cheapest, to: h.square, color: 'red' }));
    const tHl: Highlight[] = hang.map((h) => ({ square: h.square, color: 'red' }));
    const lines = hang.slice(0, 3).map((h) => `• Your ${label(h.piece, h.square)} can be taken by the ${label(b.get(h.cheapest)!, h.cheapest)}${h.reason === 'undefended' ? ' — nothing defends it.' : ' — a cheaper piece attacks it.'}`);
    const t = await game.threatNow();
    if (t) {
      const f = computeFacts(t.fen, { from: t.uci.slice(0, 2), to: t.uci.slice(2, 4), promotion: t.uci[4] });
      if (f && (f.captured || f.isCheck || f.fork || f.attacks.length)) {
        tArrows.push({ from: f.from, to: f.to, color: 'red' });
        lines.push(`• If it were their move, your opponent would play ${f.san}: it ${describeBrief(f, 'their')}.`);
      }
    }
    if (game.inCheck && game.turn === game.userColor) lines.unshift('• You are in check — deal with that first.');
    setThreats({ arrows: tArrows, highlights: tHl });
    say({ from: 'coach', tone: 'threat', title: lines.length ? 'Threats right now' : 'No direct threats', text: lines.length ? lines.join('\n') : 'Nothing of yours is under direct attack. Keep checking after every opponent move — it’s the habit that saves the most games.' });
  };

  const onWhy = () => {
    if (!lastMine) return;
    const s = shapeReport(lastMine);
    const bad = ['inaccuracy', 'mistake', 'blunder'].includes(lastMine.verdict);
    const lines = lastMine.points.map((p) => `• ${p.text}`);
    lines.push(winChanceSentence(lastMine));
    if (lastMine.better) lines.push(`Stronger was ${lastMine.better.san} — it ${lastMine.better.why}.`);
    if (lastMine.threat) lines.push(`The problem: your opponent can answer ${lastMine.threat.san}, which ${lastMine.threat.why}.`);
    say({ from: 'you', text: bad ? `Why was ${lastMine.san} a ${lastMine.verdict}?` : `Why is ${lastMine.san} good?` });
    say({ from: 'coach', tone: bad ? 'threat' : 'info', title: s.line, text: lines.join('\n') });
    setFocusPly(lastMine.ply);
  };

  const onBetter = async (ply?: number) => {
    setThreats(null);
    setHint(null);
    const r = ply ? records[ply - 1]?.report : lastMine;
    if (r?.better && r.side === 'you' && (ply || ['inaccuracy', 'mistake', 'blunder'].includes(r.verdict))) {
      const rec = records[r.ply - 1];
      const from = r.better.uci.slice(0, 2) as Square, to = r.better.uci.slice(2, 4) as Square;
      setPreview({ fen: rec.fenBefore, arrows: [{ from, to, color: 'gold' }], highlights: [{ square: from, color: 'yellow' }], label: `A better move for move ${Math.ceil(r.ply / 2)}` });
      say({ from: 'coach', tone: 'idea', title: `Instead of ${r.san}, try ${r.better.san}`, text: `${r.better.san} ${r.better.why}. The gold arrow shows it on the board.` });
      return;
    }
    if (game.turn !== game.userColor || game.over) {
      say({ from: 'coach', text: 'Let your opponent move first — then I’ll suggest a strong move for you.' });
      return;
    }
    const best = await game.bestMoveNow();
    if (!best) return;
    const f = computeFacts(game.fen, { from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] });
    if (!f) return;
    setHint({ uci: best, stage: 2 });
    say({ from: 'coach', tone: 'idea', title: `A strong move here: ${f.san}`, text: `${f.san} ${describeBrief(f, 'your')}. ${r && !['inaccuracy', 'mistake', 'blunder'].includes(r.verdict) ? `Your last move ${r.san} was already ${r.verdict === 'good' ? 'good' : 'strong'} — this is the engine’s pick for the current position.` : ''}`.trim() });
  };

  const onAsk = async (q: string) => {
    say({ from: 'you', text: q });
    const quick = (QUICK_QUESTIONS as readonly string[]).includes(q) ? answerQuick(q, askCtx) : '';
    if (!aiAvailable || !settings.aiWording) {
      say({ from: 'coach', text: quick || 'I can answer the suggested questions right now. Free-form questions need the AI coach, which isn’t available for you at the moment.' });
      return;
    }
    setAsking(true);
    const text = await askCoachAI(q, { ...buildAIContext(askCtx), groundedAnswer: quick || undefined });
    setAsking(false);
    say({ from: 'coach', text: text ?? (quick || 'Sorry — I couldn’t reach the coach just now.'), ai: !!text });
  };

  const onHint = async () => {
    if (!yourTurn) return;
    if (hint) return setHint({ ...hint, stage: 2 });
    const best = await game.bestMoveNow();
    if (best) setHint({ uci: best, stage: 1 });
  };
  const hintPiece = hint && !preview ? new Chess(game.fen).get(hint.uci.slice(0, 2) as Square) : null;

  const oppName = `Computer · ${LEVELS[game.level].label}`;
  const players = { top: { name: oppName, detail: `${LEVELS[game.level].elo} · ${LEVELS[game.level].blurb}`, color: opp, caps: theirCaps, lead: -diff },
    bottom: { name: 'You', detail: 'Learning mode · undo anytime', color: game.userColor, caps: yourCaps, lead: diff } };
  const [top, bottom] = orientation === game.userColor ? [players.top, players.bottom] : [players.bottom, players.top];

  const coach = (
    <Coach
      records={records} status={game.status} over={game.over} resultText={game.resultText} summary={game.summary} savedId={game.savedId}
      extra={extra} visual={visual} onVisual={setVisual} threatsOn={!!threats} onThreats={onThreats} onWhy={onWhy} onBetter={onBetter}
      onShowPly={(p) => { setPreview(null); setFocusPly(p); }} onAsk={onAsk} asking={asking} inspected={inspected} fen={fen}
      onNewGame={() => setDialog(true)} onReview={() => game.savedId && go(`/review/${game.savedId}`)}
      onContinue={game.continueBot}
    />
  );
  const latest = records[records.length - 1]?.report;

  return (
    <div className="md:grid md:h-screen md:grid-cols-[minmax(0,1fr)_340px] lg:grid-cols-[minmax(0,1fr)_392px]">
      <section className="flex min-w-0 flex-col items-center px-4 pb-28 pt-3 md:overflow-y-auto md:pb-6 md:pt-5">
        <div className="w-full max-w-[min(100%,max(280px,calc(100dvh_-_330px)))] md:max-w-[min(100%,calc(100vh_-_190px))]">
          <PlayerBar name={top.name} detail={top.detail} color={top.color} captured={top.caps} lead={Math.max(0, top.lead)} toMove={!game.over && turn === top.color} thinking={top.color === opp && game.status === 'thinking'} />
          <div className="flex gap-2.5 py-1.5">
            <EvalBar cp={(viewing ? report : latest)?.evalAfter ?? 0} mate={(viewing ? report : latest)?.mateAfter ?? null} orientation={orientation} />
            <div ref={boardArea} className="relative min-w-0 flex-1" data-tour="board">
              <span className="sr-only" aria-live="polite" aria-atomic="true">{reply}</span>
              <Board
                fen={fen}
                orientation={orientation}
                interactive={yourTurn && !dialog && !tour && !risk}
                onMove={(f, t, promo, byDrag) => {
                  setInspected(null);
                  setThreats(null);
                  const warn = settings.safetyNet ? moveRisk(game.fen, f, t, promo) : null;
                  if (warn) { setRisk({ from: f, to: t, promo, byDrag, text: warn }); return false; }
                  setRisk(null);
                  return game.tryMove(f, t, promo, byDrag);
                }}
                riskyTarget={settings.safetyNet ? (f, t) => !!moveRisk(game.fen, f, t) : undefined}
                legalTargets={(s) => (viewing ? [] : game.legalMoves(s))}
                lastMove={preview ? preview.lastMove ?? null : viewRec ? { from: viewRec.from, to: viewRec.to } : null}
                animateLast={!viewing && !game.lastMoveByDrag}
                arrows={arrows}
                highlights={highlights}
                inspector
                onInspect={setInspected}
              />
              <AnimatePresence>
                {risk && !viewing && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} role="alertdialog" aria-label="Careful"
                    onKeyDown={(e) => e.key === 'Escape' && closeRisk()}
                    className="absolute inset-x-3 bottom-3 z-30 rounded-2xl bg-surface p-4 shadow-lift ring-1 ring-bad/30 sm:inset-x-auto sm:left-1/2 sm:w-[360px] sm:-translate-x-1/2">
                    <div className="flex gap-2.5">
                      <ShieldAlert size={18} className="mt-0.5 shrink-0 text-bad" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-bad">Careful!</div>
                        <p className="text-sm leading-snug">{risk.text}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => game.tryMove(risk.from, risk.to, risk.promo, risk.byDrag) && closeRisk()}>Play it anyway</Button>
                      <Button size="sm" variant="dark" autoFocus onClick={closeRisk}>Choose another move</Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {viewing && (
                  <motion.button initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                    onClick={() => { setPreview(null); setFocusPly(null); }}
                    className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm font-medium text-bg shadow-lift">
                    {preview ? preview.label : `Viewing move ${Math.ceil(viewPly / 2)}`} <span className="opacity-60">·</span> Back to game <X size={14} />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
          <PlayerBar name={bottom.name} detail={bottom.detail} color={bottom.color} captured={bottom.caps} lead={Math.max(0, bottom.lead)} toMove={!game.over && turn === bottom.color} />

          {game.status === 'waiting' && (
            <motion.button initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} onClick={game.continueBot}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-lime py-3 text-sm font-semibold text-[rgb(28,30,27)] md:hidden">
              Continue — opponent’s turn <ChevronRight size={16} aria-hidden="true" />
            </motion.button>
          )}
          <div data-tour="toolbar" className="mt-2 flex items-center gap-1 rounded-2xl bg-surface p-1.5 shadow-soft">
            <Button size="sm" variant="dark" icon={Plus} onClick={() => setDialog(true)}>New</Button>
            <div className="mx-1 h-5 w-px bg-line" />
            <IconButton icon={Undo2} label="Undo your last move" onClick={() => { setHint(null); game.undo(); }} disabled={!records.some((r) => r.side === 'you') || game.status === 'thinking'} />
            <IconButton icon={RotateCcw} label="Restart this game" onClick={() => game.restart()} disabled={!records.length} />
            <IconButton icon={Lightbulb} label={hint?.stage === 1 ? 'Show the hint move' : 'Hint'} active={!!hint} onClick={onHint} disabled={!yourTurn || game.status !== 'idle'} />
            <IconButton icon={ArrowUpDown} label="Flip board" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))} />
            <IconButton icon={CircleHelp} label="Show the quick tour" onClick={() => setTour(true)} />
            <IconButton icon={Flag} label="Resign" onClick={() => game.resign()} disabled={game.over || !records.length} />
            <div className="mx-1 h-5 w-px bg-line" />
            <div className="min-w-0 flex-1"><MoveStrip moves={records} current={viewPly !== lastPly ? viewPly : null} onPick={(p) => { setPreview(null); setFocusPly(p === lastPly ? null : p); }} /></div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Legend />
            {engine !== 'ready' && <span className={cx('text-xs', engine === 'error' ? 'text-bad' : 'text-muted')}>{engine === 'loading' ? 'Loading Stockfish…' : 'Stockfish failed to load — grading is off.'}</span>}
            {game.engineError && <span className="text-xs text-bad">{game.engineError}</span>}
          </div>
          {hintPiece && hint && (
            <p className="mt-3 rounded-xl bg-learn/10 px-3 py-2 text-sm">
              <Lightbulb size={14} className="mr-1.5 inline text-learn" aria-hidden="true" />
              Look at your <b>{label(hintPiece, hint.uci.slice(0, 2) as Square)}</b>{hint.stage === 2 ? ` → ${hint.uci.slice(2, 4)}` : ' — can you find a strong move for it?'}
            </p>
          )}
        </div>
      </section>

      {/* Desktop/tablet: persistent coach column */}
      <aside data-tour="coach" className="hidden min-h-0 border-l border-line/70 bg-bg md:flex md:h-screen md:flex-col">{coach}</aside>

      {/* Mobile: coach bottom sheet */}
      <motion.div
        className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 flex flex-col overflow-hidden rounded-t-3xl bg-bg shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.25)] ring-1 ring-line/70 md:hidden"
        animate={{ height: sheet ? '72vh' : 64 }} transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.15}
        onDragEnd={(_, info) => { if (info.offset.y < -40) setSheet(true); if (info.offset.y > 40) setSheet(false); }}
      >
        <button data-tour="coach" onClick={() => setSheet((s) => !s)} className="flex h-16 shrink-0 items-center gap-3 px-4 text-left" aria-expanded={sheet} aria-label={sheet ? 'Collapse coach' : 'Open coach'}>
          <span className="absolute left-1/2 top-1.5 h-1 w-9 -translate-x-1/2 rounded-full bg-line" />
          {latest ? <VerdictBadge v={latest.verdict} /> : <span className="text-sm font-medium">Coach</span>}
          <span className="min-w-0 flex-1 truncate text-sm">{latest ? latest.llmText ?? shapeReport(latest).line : 'Make a move — I’ll explain it.'}</span>
          <ChevronUp size={18} className={cx('shrink-0 text-muted transition-transform', sheet && 'rotate-180')} />
        </button>
        {sheet && <div className="min-h-0 flex-1 border-t border-line/70">{coach}</div>}
      </motion.div>

      {tour && !dialog && <Tour id="play" steps={PLAY_TOUR} onClose={() => setTour(false)} />}
      <NewGameDialog open={dialog} canClose={game.gameKey > 0} onClose={() => setDialog(false)}
        onStart={(c, l) => { setDialog(false); setInspected(null); game.newGame(c, l); }} />
    </div>
  );
}
