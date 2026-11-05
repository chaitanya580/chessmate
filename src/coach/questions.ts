// Grounded answers for the "Ask the coach" panel. Quick questions are answered deterministically from
// the board + engine; free-form questions go to the language model with the same verified context.
import { Chess, type Color } from 'chess.js';
import { boardFromFen, computeFacts, hangingPieces, label, material, NAME, other } from '../chess/analysis';
import { describeBrief, fmtEval, type MoveReport } from './report';
import type { Analysis } from '../engine/stockfish';

export const QUICK_QUESTIONS = [
  'What is the best move here?',
  'Why was my last move good or bad?',
  'What is my opponent threatening?',
  'Explain this position like I’m a beginner',
  'Why is controlling the centre important?',
] as const;

export interface AskContext {
  fen: string;
  userColor: Color;
  analysis: Analysis | null;
  lastMine?: MoveReport;
  lastTheirs?: MoveReport;
}

function evalSentence(cp: number, mate: number | null, me: Color) {
  const s = me === 'w' ? 1 : -1;
  if (mate !== null) return Math.sign(mate) === s ? `You have a forced checkmate (mate in ${Math.abs(mate)})!` : `Your opponent has a forced checkmate in ${Math.abs(mate)} — defend carefully.`;
  const v = (cp * s) / 100;
  if (Math.abs(v) < 0.4) return 'The position is roughly equal.';
  const who = v > 0 ? 'You are' : 'Your opponent is';
  return `${who} ${Math.abs(v) < 1.5 ? 'slightly better' : Math.abs(v) < 3.5 ? 'clearly better' : 'winning'} (engine: ${fmtEval(cp, mate)}).`;
}

export function threatsAgainst(fen: string, me: Color) {
  const b = boardFromFen(fen);
  return hangingPieces(b, me);
}

export function answerQuick(q: string, ctx: AskContext): string {
  const me = ctx.userColor;
  const chess = new Chess(ctx.fen);
  switch (q) {
    case QUICK_QUESTIONS[0]: {
      if (chess.turn() !== me) return 'It’s your opponent’s turn right now — ask again when it’s your move.';
      const best = ctx.analysis?.bestMove;
      if (!best) return 'The engine is still thinking — try again in a second.';
      const f = computeFacts(ctx.fen, { from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] });
      if (!f) return 'I could not read the engine’s move.';
      return `The engine’s top choice is ${f.san}: it ${describeBrief(f, 'your')}. ${evalSentence(ctx.analysis!.lines[0].cp, ctx.analysis!.lines[0].mate, me)}`;
    }
    case QUICK_QUESTIONS[1]: {
      const r = ctx.lastMine;
      if (!r) return 'You haven’t made a move yet — play one and I’ll break it down.';
      const lines = [`${r.san}: ${r.headline}`, ...r.points.map((p) => `• ${p.text}`)];
      if (r.better) lines.push(`Stronger was ${r.better.san} — it ${r.better.why}.`);
      if (r.threat) lines.push(`The problem: your opponent can answer ${r.threat.san}, which ${r.threat.why}.`);
      return lines.join('\n');
    }
    case QUICK_QUESTIONS[2]: {
      const lines: string[] = [];
      if (chess.inCheck() && chess.turn() === me) lines.push('You are in check — you must deal with that first: move the king, block, or capture the checking piece.');
      const hang = threatsAgainst(ctx.fen, me);
      const b = boardFromFen(ctx.fen);
      for (const h of hang.slice(0, 3)) {
        const by = b.get(h.cheapest)!;
        lines.push(`• Your ${label(h.piece, h.square)} can be taken by the ${label(by, h.cheapest)}${h.reason === 'undefended' ? ' (it has no defenders)' : ' (a cheaper piece attacks it)'}.`);
      }
      if (!hang.length && ctx.lastTheirs?.points.length) {
        const atk = ctx.lastTheirs.points.filter((p) => p.kind === 'attack').map((p) => `• ${p.text}`);
        lines.push(...atk.slice(0, 2));
      }
      return lines.length ? lines.join('\n') : 'Nothing is directly threatened right now. Still, check every opponent move for new attacks — that habit prevents most beginner losses.';
    }
    case QUICK_QUESTIONS[3]: {
      const b = boardFromFen(ctx.fen);
      const mat = material(b) * (me === 'w' ? 1 : -1);
      const lines = [
        mat === 0 ? 'Material is level — both sides have the same value of pieces.' : `You are ${mat > 0 ? 'up' : 'down'} ${Math.abs(mat)} point${Math.abs(mat) === 1 ? '' : 's'} of material (pawn = 1, knight/bishop = 3, rook = 5, queen = 9).`,
      ];
      if (ctx.analysis?.lines[0]) lines.push(evalSentence(ctx.analysis.lines[0].cp, ctx.analysis.lines[0].mate, me));
      const mine = hangingPieces(b, me), theirs = hangingPieces(b, other(me));
      if (mine.length) lines.push(`Watch out: your ${mine.map((h) => label(h.piece, h.square)).join(', ')} ${mine.length > 1 ? 'are' : 'is'} not safe.`);
      if (theirs.length) lines.push(`Opportunity: their ${theirs.map((h) => label(h.piece, h.square)).join(', ')} ${theirs.length > 1 ? 'are' : 'is'} loose.`);
      const undeveloped = [...b.entries()].filter(([s, p]) => p.color === me && (p.type === 'n' || p.type === 'b') && s[1] === (me === 'w' ? '1' : '8'));
      if (undeveloped.length && Number(ctx.fen.split(' ')[5]) <= 15)
        lines.push(`Plan: develop your ${undeveloped.map(([, p]) => NAME[p.type]).join(' and ')} and get your king castled.`);
      return lines.join('\n');
    }
    case QUICK_QUESTIONS[4]:
      return 'Pieces in the centre reach more squares: a knight on e4 controls 8 squares, but a knight in the corner only 2. Controlling d4, d5, e4 and e5 also gives your pieces easy routes to either side of the board and makes it harder for your opponent to find good squares. That’s why strong openings start with central pawns (e4/d4) and develop knights toward the centre.';
  }
  return '';
}

export function buildAIContext(ctx: AskContext) {
  const a = ctx.analysis;
  const best = a?.bestMove ? computeFacts(ctx.fen, { from: a.bestMove.slice(0, 2), to: a.bestMove.slice(2, 4), promotion: a.bestMove[4] }) : null;
  const b = boardFromFen(ctx.fen);
  return {
    fen: ctx.fen,
    playerColor: ctx.userColor === 'w' ? 'white' : 'black',
    sideToMove: ctx.fen.split(' ')[1] === 'w' ? 'white' : 'black',
    evaluation: a?.lines[0] ? evalSentence(a.lines[0].cp, a.lines[0].mate, ctx.userColor) : 'unknown',
    engineBestMove: best ? `${best.san} — ${describeBrief(best, ctx.fen.split(' ')[1] === ctx.userColor ? 'your' : 'their')}` : null,
    playerPiecesInDanger: hangingPieces(b, ctx.userColor).map((h) => label(h.piece, h.square)),
    opponentPiecesLoose: hangingPieces(b, other(ctx.userColor)).map((h) => label(h.piece, h.square)),
    lastPlayerMove: ctx.lastMine ? { move: ctx.lastMine.san, verdict: ctx.lastMine.verdict, notes: ctx.lastMine.points.map((p) => p.text), better: ctx.lastMine.better } : null,
    lastOpponentMove: ctx.lastTheirs ? { move: ctx.lastTheirs.san, notes: ctx.lastTheirs.points.map((p) => p.text) } : null,
  };
}
