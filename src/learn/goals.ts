// Lesson answer checking. A lesson step states a GOAL ("create a fork", "win material") and any move
// that achieves it on the real board is accepted — answers are verified, not hard-coded.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import {
  CENTER, NAME, VALUE, attacksFrom, boardOf, boardFromFen, computeFacts, fileRank, hangInfo, hangingPieces, label, other,
  type Board, type MoveFacts,
} from '../chess/analysis';
import { describeBrief } from '../coach/report';

export type Goal =
  | 'any' | 'check' | 'mate' | 'fork' | 'pin' | 'skewer' | 'discovered' | 'win-material'
  | 'castle' | 'develop' | 'develop-center' | 'center-pawn' | 'safe' | 'open-file' | 'promote';

type Test = (f: MoveFacts, after: Board) => boolean;

const TESTS: Record<Goal, Test> = {
  any: () => true,
  check: (f) => f.isCheck,
  mate: (f) => f.isMate,
  fork: (f) => !!f.fork,
  pin: (f) => f.pins.length > 0,
  skewer: (f) => f.skewers.length > 0,
  discovered: (f) => f.discovered.length > 0,
  'win-material': (f, after) => !!f.captured && (VALUE[f.captured] > VALUE[f.piece] || !hangInfo(after, f.to)),
  castle: (f) => f.development === 'castle',
  develop: (f) => f.development === 'develop',
  'develop-center': (f) => f.development === 'develop' && f.centerControl.length > 0,
  'center-pawn': (f) => f.piece === 'p' && CENTER.includes(f.to),
  safe: (f, after) => hangingPieces(after, f.color).filter((h) => h.piece !== 'p').length === 0,
  'open-file': (f, after) => f.piece === 'r' && ![...after.entries()].some(([s, p]) => p.type === 'p' && s[0] === f.to[0]),
  promote: (f) => !!f.promotion,
};

export const GOAL_HINT: Record<Goal, string> = {
  any: '',
  check: 'Look for a move that attacks the enemy king.',
  mate: 'Look for a check the king cannot escape: no safe square, no block, no capture.',
  fork: 'Look for a square where ONE of your pieces attacks TWO valuable enemy pieces at once.',
  pin: 'Line up your bishop, rook or queen so an enemy piece is stuck in front of its king or queen.',
  skewer: 'Attack the most valuable piece along a line — when it moves, the piece behind it falls.',
  discovered: 'Move a piece out of the way so a piece BEHIND it gets a new line of attack.',
  'win-material': 'Find a capture that is truly free — check who can recapture before you take.',
  castle: 'Castle: the king moves two squares toward a rook, and the rook jumps over it.',
  develop: 'Bring a knight or bishop off the back rank.',
  'develop-center': 'Develop a piece to a square where it points at the centre (d4, d5, e4, e5).',
  'center-pawn': 'Push a pawn to one of the four centre squares: d4, e4, d5 or e5.',
  safe: 'Make sure none of your pieces can be captured for free after your move.',
  'open-file': 'An open file has no pawns on it at all. Put your rook there.',
  promote: 'Get your pawn to the last rank and turn it into a queen.',
};

export interface CheckResult { ok: boolean; facts: MoveFacts | null; feedback: string }

function afterBoard(fen: string, uci: string) {
  const c = new Chess(fen);
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return boardOf(c);
}

export function checkMove(fen: string, uci: string, goals: Goal[], piece?: PieceSymbol): CheckResult {
  const f = computeFacts(fen, { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (!f) return { ok: false, facts: null, feedback: 'That move is not legal here.' };
  if (piece && f.piece !== piece) return { ok: false, facts: f, feedback: `Use your ${NAME[piece]} for this one.` };
  const after = afterBoard(fen, uci);
  const failed = goals.find((g) => !TESTS[g](f, after));
  if (!failed) return { ok: true, facts: f, feedback: '' };

  // Grounded explanation of why it doesn't work
  let why = `${f.san} ${describeBrief(f, 'your')}`;
  if (f.captured && failed === 'win-material') {
    const h = hangInfo(after, f.to);
    if (h) why = `After ${f.san}, your ${NAME[f.piece]} can be captured by the ${label(after.get(h.cheapest)!, h.cheapest)} — you would lose more than you won`;
  } else if (failed === 'safe') {
    const h = hangingPieces(after, f.color).find((x) => x.piece !== 'p');
    if (h) why = `After ${f.san}, your ${label(h.piece, h.square)} can still be captured`;
  } else if (failed === 'mate' && f.isCheck) {
    why = `${f.san} is check, but the king can escape`;
  }
  return { ok: false, facts: f, feedback: `${why}. ${GOAL_HINT[failed]}` };
}

/** Every legal move that satisfies the goals — used for hints and to verify lessons. */
export function solutions(fen: string, goals: Goal[], piece?: PieceSymbol): string[] {
  return new Chess(fen).moves({ verbose: true })
    .map((m) => m.lan)
    .filter((uci) => checkMove(fen, uci, goals, piece).ok);
}

export type FindTarget = 'moves' | 'attacks' | 'hanging' | 'passed' | 'given';

export function passedPawns(b: Board, color: Color): Square[] {
  const out: Square[] = [];
  for (const [s, p] of b) {
    if (p.type !== 'p' || p.color !== color) continue;
    const [f, r] = fileRank(s);
    const blocked = [...b.entries()].some(([t, q]) => {
      if (q.type !== 'p' || q.color === color) return false;
      const [tf, tr] = fileRank(t);
      return Math.abs(tf - f) <= 1 && (color === 'w' ? tr > r : tr < r);
    });
    if (!blocked) out.push(s);
  }
  return out;
}

export function findTargets(fen: string, target: FindTarget, square?: Square, color?: Color, squares?: Square[]): Square[] {
  const b = boardFromFen(fen);
  const side = color ?? (fen.split(' ')[1] as Color);
  switch (target) {
    case 'given':
      return squares ?? [];
    case 'moves':
      return [...new Set(new Chess(fen).moves({ square: square!, verbose: true }).map((m) => m.to))];
    case 'attacks':
      return attacksFrom(b, square!);
    case 'hanging':
      return hangingPieces(b, side).map((h) => h.square);
    case 'passed':
      return passedPawns(b, side);
  }
}

export { other };
