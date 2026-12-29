// Game controller: move → validate (chess.js) → Stockfish → analysis layer → coach report → bot reply.
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { Chess, type Color, type Square } from 'chess.js';
import { getEngine } from '../engine/stockfish';
import { buildReport, type Analysis, type MoveReport } from 'chess-move-explainer';
import { chooseBotMove, type Level } from '../coach/bot';
import { summarize, type GameSummary } from '../coach/summary';
import { saveGame, type SavedGame } from './storage';
import { enrichReport } from '../coach/llm';
import { trackProductEvent, trackProductEventOnce } from '../lib/analytics';

export interface PlyRecord {
  ply: number;
  san: string;
  uci: string;
  from: Square;
  to: Square;
  color: Color;
  side: 'you' | 'opponent';
  fenBefore: string;
  fenAfter: string;
  captured?: string;
  report?: MoveReport;
}

export type Status = 'idle' | 'analysing' | 'thinking' | 'waiting';

interface GameData {
  id: number;
  chess: Chess;
  userColor: Color;
  level: Level;
  records: PlyRecord[];
  status: Status;
  over: boolean;
  outcome: 'win' | 'loss' | 'draw' | null;
  resultText: string;
  engineError: string | null;
  summary: GameSummary | null;
  savedId: string | null;
  lastMoveByDrag: boolean;
}

const EMPTY: Analysis = { fen: '', depth: 0, lines: [], bestMove: null };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useGame(opts: { aiCoach: boolean; pauseAfterMove?: boolean }) {
  const g = useRef<GameData>({
    id: 0, chess: new Chess(), userColor: 'w', level: 'beginner', records: [], status: 'idle', over: false,
    outcome: null, resultText: '', engineError: null, summary: null, savedId: null, lastMoveByDrag: false,
  });
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const cache = useRef(new Map<string, Analysis>());
  const aiCoach = useRef(opts.aiCoach);
  aiCoach.current = opts.aiCoach;
  const pause = useRef(!!opts.pauseAfterMove);
  pause.current = !!opts.pauseAfterMove;

  const analyse = useCallback(async (fen: string): Promise<Analysis> => {
    const hit = cache.current.get(fen);
    if (hit) return hit;
    if (new Chess(fen).isGameOver()) return { ...EMPTY, fen };
    try {
      const a = await getEngine().analyse(fen, { depth: 13, movetime: 1500, multipv: 5 });
      cache.current.set(fen, a);
      return a;
    } catch {
      g.current.engineError = 'The Stockfish engine could not start in this browser, so move grading is unavailable.';
      rerender();
      return { ...EMPTY, fen };
    }
  }, []);

  const finishIfOver = useCallback(() => {
    const d = g.current;
    const c = d.chess;
    if (!c.isGameOver()) return false;
    d.over = true;
    if (c.isCheckmate()) {
      const winner = c.turn() === 'w' ? 'b' : 'w';
      d.outcome = winner === d.userColor ? 'win' : 'loss';
      d.resultText = d.outcome === 'win' ? 'You won by checkmate!' : 'Checkmated — you lost this one.';
    } else {
      d.outcome = 'draw';
      d.resultText = c.isStalemate() ? 'Draw by stalemate.' : c.isThreefoldRepetition() ? 'Draw by repetition.'
        : c.isInsufficientMaterial() ? 'Draw — not enough material to checkmate.' : 'Draw by the 50-move rule.';
    }
    return true;
  }, []);

  const finalize = useCallback(async (gameId: number) => {
    const d = g.current;
    // wait for any in-flight reports so the summary is complete
    for (let i = 0; i < 40 && d.records.some((r) => !r.report) && d.id === gameId; i++) await sleep(150);
    if (d.id !== gameId) return;
    const reports = d.records.map((r) => r.report).filter(Boolean) as MoveReport[];
    d.summary = summarize(reports, d.userColor);
    const id = `${Date.now()}`;
    d.savedId = id;
    const saved: SavedGame = {
      id, date: new Date().toISOString(), userColor: d.userColor, level: d.level, outcome: d.outcome ?? 'draw',
      resultText: d.resultText, pgn: d.chess.pgn(),
      plies: d.records.map((r) => ({ san: r.san, uci: r.uci, fenBefore: r.fenBefore, fenAfter: r.fenAfter, report: r.report })),
      summary: d.summary,
    };
    saveGame(saved);
    trackProductEvent('game_completed', {
      outcome: saved.outcome,
      level: saved.level,
      moves: saved.summary.totalMoves,
      accuracy: Math.round(saved.summary.accuracy),
    });
    rerender();
  }, []);

  const pushMove = (move: { from: string; to: string; promotion?: string }, side: 'you' | 'opponent'): PlyRecord | null => {
    const d = g.current;
    const fenBefore = d.chess.fen();
    let m;
    try {
      m = d.chess.move(move);
    } catch {
      return null;
    }
    const rec: PlyRecord = {
      ply: d.records.length + 1, san: m.san, uci: m.lan, from: m.from, to: m.to, color: m.color, side,
      fenBefore, fenAfter: d.chess.fen(), captured: m.captured,
    };
    d.records.push(rec);
    return rec;
  };

  const earlierTo = (color: Color, upto: number) =>
    g.current.records.filter((r) => r.color === color && r.ply < upto).map((r) => r.to);

  const grade = useCallback(async (rec: PlyRecord, gameId: number) => {
    const before = await analyse(rec.fenBefore);
    const after = new Chess(rec.fenAfter).isGameOver() ? null : await analyse(rec.fenAfter);
    if (g.current.id !== gameId) return null;
    const report = buildReport({
      ply: rec.ply, side: rec.side, fenBefore: rec.fenBefore, fenAfter: rec.fenAfter, uci: rec.uci,
      before, after, earlierTo: earlierTo(rec.color, rec.ply),
      hintPrompt: 'Tap “Hint” if you get stuck.',
    });
    rec.report = report;
    rerender();
    if (aiCoach.current) {
      enrichReport(report, rec.fenAfter).then((text) => {
        if (text && g.current.id === gameId) {
          report.llmText = text;
          rerender();
        }
      });
    }
    return after;
  }, [analyse]);

  const botTurn = useCallback(async (gameId: number) => {
    const d = g.current;
    d.status = 'thinking';
    rerender();
    const started = Date.now();
    const fen = d.chess.fen();
    const a = await analyse(fen);
    if (d.id !== gameId) return;
    const uci = a.lines.length ? chooseBotMove(fen, a, d.level) : (() => {
      const ms = new Chess(fen).moves({ verbose: true });
      return ms.length ? ms[Math.floor(Math.random() * ms.length)].lan : null;
    })();
    await sleep(Math.max(0, 450 + Math.random() * 400 - (Date.now() - started)));
    if (d.id !== gameId || !uci) return;
    const rec = pushMove({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }, 'opponent');
    d.lastMoveByDrag = false;
    d.status = 'analysing';
    rerender();
    if (!rec) return;
    const over = finishIfOver();
    await grade(rec, gameId);
    if (d.id !== gameId) return;
    d.status = 'idle';
    rerender();
    if (over) void finalize(gameId);
  }, [analyse, grade, finishIfOver, finalize]);

  const newGame = useCallback((userColor: Color, level: Level) => {
    const d = g.current;
    Object.assign(d, {
      id: d.id + 1, chess: new Chess(), userColor, level, records: [], status: 'idle', over: false, outcome: null,
      resultText: '', summary: null, savedId: null,
    });
    rerender();
    trackProductEvent('game_started', { level, color: userColor });
    const id = d.id;
    if (userColor === 'b') void botTurn(id);
    else void analyse(d.chess.fen());
  }, [botTurn, analyse]);

  /** Returns true if the move was legal and accepted. */
  const tryMove = useCallback((from: Square, to: Square, promotion?: string, byDrag = false) => {
    const d = g.current;
    if (d.over || d.status === 'thinking' || d.chess.turn() !== d.userColor) return false;
    const rec = pushMove({ from, to, promotion }, 'you');
    if (!rec) return false;
    d.lastMoveByDrag = byDrag;
    if (d.records.filter((r) => r.side === 'you').length === 1) {
      trackProductEventOnce('first_coached_move', { level: d.level });
    }
    d.status = 'analysing';
    rerender();
    const id = d.id;
    void (async () => {
      const over = finishIfOver();
      await grade(rec, id);
      if (d.id !== id) return;
      if (over) {
        d.status = 'idle';
        rerender();
        void finalize(id);
      } else if (pause.current) {
        // Learning pace: the computer waits until the player has read the coach.
        d.status = 'waiting';
        rerender();
      } else void botTurn(id);
    })();
    return true;
  }, [grade, botTurn, finishIfOver, finalize]);

  /** Learning mode: take back your last move (and the reply to it). */
  const undo = useCallback(() => {
    const d = g.current;
    if (!d.records.some((r) => r.side === 'you')) return;
    d.id += 1; // cancel anything in flight
    while (d.records.length) {
      const r = d.records.pop()!;
      d.chess.undo();
      if (r.side === 'you') break;
    }
    Object.assign(d, { status: 'idle', over: false, outcome: null, resultText: '', summary: null, savedId: null });
    rerender();
    // re-attach any reports that were still pending for remaining moves
    const id = d.id;
    d.records.filter((r) => !r.report).forEach((r) => void grade(r, id));
  }, [grade]);

  const resign = useCallback(() => {
    const d = g.current;
    if (d.over || !d.records.length) return;
    d.id += 1;
    Object.assign(d, { over: true, outcome: 'loss', resultText: 'You resigned.', status: 'idle' });
    rerender();
    const id = d.id;
    d.records.filter((r) => !r.report).forEach((r) => void grade(r, id));
    void finalize(id);
  }, [finalize, grade]);

  /** What would the opponent do if it were their turn? (null-move analysis, grounded in Stockfish) */
  const threatNow = useCallback(async () => {
    const c = g.current.chess;
    if (c.inCheck() || g.current.over) return null;
    const parts = c.fen().split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    const fen = parts.join(' ');
    try {
      new Chess(fen);
    } catch {
      return null;
    }
    const a = await analyse(fen);
    if (!a.bestMove) return null;
    return { fen, uci: a.bestMove };
  }, [analyse]);

  /** Let the computer reply (used when pause-after-move is on). */
  const continueBot = useCallback(() => {
    const d = g.current;
    if (d.status !== 'waiting' || d.over || d.chess.turn() === d.userColor) return;
    void botTurn(d.id);
  }, [botTurn]);

  const restart = useCallback(() => newGame(g.current.userColor, g.current.level), [newGame]);

  const bestMoveNow = useCallback(async () => {
    const a = await analyse(g.current.chess.fen());
    return a.bestMove;
  }, [analyse]);

  useEffect(() => {
    void analyse(new Chess().fen());
  }, [analyse]);

  const d = g.current;
  return {
    fen: d.chess.fen(),
    turn: d.chess.turn(),
    inCheck: d.chess.inCheck(),
    records: d.records,
    userColor: d.userColor,
    level: d.level,
    status: d.status,
    over: d.over,
    outcome: d.outcome,
    resultText: d.resultText,
    summary: d.summary,
    savedId: d.savedId,
    engineError: d.engineError,
    lastMoveByDrag: d.lastMoveByDrag,
    legalMoves: (s: Square) => d.chess.moves({ square: s, verbose: true }),
    newGame,
    tryMove,
    undo,
    resign,
    bestMoveNow,
    threatNow,
    restart,
    continueBot,
    getAnalysis: (fen: string) => cache.current.get(fen) ?? null,
    gameKey: d.id,
  };
}

export type GameApi = ReturnType<typeof useGame>;
