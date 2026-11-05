// Turns verified facts (analysis.ts) + engine numbers (stockfish.ts) into a coach report:
// a verdict, short explanations, and the arrows/highlights drawn on the board.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { NAME, VALUE, attackersOf, computeFacts, hangingPieces, label, type MoveFacts } from '../chess/analysis';
import { MATE_CP, winPct, type Analysis } from '../engine/stockfish';

export type Verdict = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'forced' | 'checkmate';
export type Side = 'you' | 'opponent';
export type ArrowColor = 'green' | 'blue' | 'red' | 'gold';
export type HighlightColor = 'red' | 'yellow' | 'green' | 'blue';
export interface Arrow { from: Square; to: Square; color: ArrowColor }
export interface Highlight { square: Square; color: HighlightColor }
export type PointKind = 'good' | 'attack' | 'defend' | 'warn' | 'danger' | 'idea';
export interface CoachPoint { kind: PointKind; text: string }

export interface MoveReport {
  ply: number;
  side: Side;
  san: string;
  color: Color;
  verdict: Verdict;
  wpLoss: number;
  accuracy: number;
  evalBefore: number; // white POV cp
  evalAfter: number; // white POV cp
  mateAfter: number | null; // white POV
  headline: string;
  points: CoachPoint[];
  better?: { san: string; uci: string; why: string };
  threat?: { san: string; uci: string; why: string };
  hint?: { san: string; uci: string; why: string };
  arrows: Arrow[];
  highlights: Highlight[];
  tags: string[];
  /** Optional friendlier wording written by the language model from the points above. */
  llmText?: string;
}

export const VERDICT_META: Record<Verdict, { label: string; color: string; icon: string }> = {
  best: { label: 'Best move', color: 'text-emerald-400 bg-emerald-500/15', icon: '★' },
  excellent: { label: 'Excellent', color: 'text-emerald-400 bg-emerald-500/15', icon: '!' },
  good: { label: 'Good', color: 'text-sky-400 bg-sky-500/15', icon: '✓' },
  forced: { label: 'Only move', color: 'text-slate-400 bg-slate-500/15', icon: '→' },
  inaccuracy: { label: 'Inaccuracy', color: 'text-amber-400 bg-amber-500/15', icon: '?!' },
  mistake: { label: 'Mistake', color: 'text-orange-400 bg-orange-500/15', icon: '?' },
  blunder: { label: 'Blunder', color: 'text-rose-400 bg-rose-500/15', icon: '??' },
  checkmate: { label: 'Checkmate', color: 'text-emerald-400 bg-emerald-500/15', icon: '#' },
};

export const moveAccuracy = (loss: number) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const pts = (v: number) => `${v} point${v === 1 ? '' : 's'}`;

/** Short "what this move does" phrase, used for suggested alternatives and threats. */
export function describeBrief(f: MoveFacts, owner: 'your' | 'their'): string {
  const theirs = owner === 'your' ? "your opponent's" : 'your';
  const parts: string[] = [];
  if (f.isMate) return 'delivers checkmate';
  if (f.captured) parts.push(`captures ${theirs} ${NAME[f.captured]} on ${f.to}`);
  if (f.fork) parts.push(`forks the ${list(f.fork.map((s) => NAME[boardPieceAt(f, s)]))}`);
  else if (f.isCheck) parts.push('gives check');
  if (f.pins[0]) parts.push(`pins the ${NAME[pieceOn(f, f.pins[0].front)]}`);
  if (!f.captured && f.attacks[0]) parts.push(`attacks the ${label(f.attacks[0].piece, f.attacks[0].square)}`);
  if (f.threatsSolved[0]) parts.push(`saves ${owner} ${label(f.threatsSolved[0].piece, f.threatsSolved[0].square)}`);
  if (f.development === 'castle') parts.push(`gets ${owner} king to safety`);
  if (f.development === 'develop') parts.push('develops a new piece');
  if (f.centerControl.length && parts.length < 2) parts.push('fights for the centre');
  if (f.promotion) parts.unshift(`promotes to a ${NAME[f.promotion]}`);
  return parts.length ? list(parts.slice(0, 2)) : 'keeps the position solid';
}

const boardAfterOf = (f: MoveFacts) => f.after;
const boardPieceAt = (f: MoveFacts, s: Square): PieceSymbol => f.after.get(s)!.type;
const pieceOn = boardPieceAt;

function facts(fen: string, uci: string, earlierTo: Square[] = []) {
  return computeFacts(fen, { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }, earlierTo);
}

export function uciToSan(fen: string, uci: string) {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return uci;
  }
}

export interface BuildArgs {
  ply: number;
  side: Side;
  fenBefore: string;
  fenAfter: string;
  uci: string;
  before: Analysis;
  after: Analysis | null; // null when the game ended
  earlierTo: Square[];
}

export function buildReport(a: BuildArgs): MoveReport {
  const f = facts(a.fenBefore, a.uci, a.earlierTo)!;
  const me = f.color;
  const sign = me === 'w' ? 1 : -1;
  const own = a.side === 'you' ? 'your' : 'their';
  const theirs = a.side === 'you' ? "your opponent's" : 'your';
  const bAfter = boardAfterOf(f);

  // ---- Engine verdict ----
  const evalBefore = a.before.lines[0]?.cp ?? 0;
  let evalAfter = a.after?.lines[0]?.cp ?? 0;
  let mateAfter = a.after?.lines[0]?.mate ?? null;
  if (f.isMate) {
    evalAfter = sign * MATE_CP;
    mateAfter = 0;
  } else if (f.isDraw || f.isStalemate) {
    evalAfter = 0;
    mateAfter = null;
  }
  const wpLoss = Math.max(0, winPct(sign * evalBefore) - winPct(sign * evalAfter));
  const legalCount = new Chess(a.fenBefore).moves().length;
  let verdict: Verdict;
  if (f.isMate) verdict = 'checkmate';
  else if (legalCount === 1) verdict = 'forced';
  else if (a.before.bestMove === a.uci && wpLoss < 2) verdict = 'best';
  else if (wpLoss < 2) verdict = 'excellent';
  else if (wpLoss < 5) verdict = 'good';
  else if (wpLoss < 10) verdict = 'inaccuracy';
  else if (wpLoss < 20) verdict = 'mistake';
  else verdict = 'blunder';

  const points: CoachPoint[] = [];
  const arrows: Arrow[] = [];
  const highlights: Highlight[] = [];
  const P = (kind: PointKind, text: string) => points.push({ kind, text });
  const atkColor: ArrowColor = a.side === 'you' ? 'green' : 'red';
  const pieceName = NAME[f.piece];

  // ---- What happened ----
  if (f.isMate) P('good', a.side === 'you' ? 'Checkmate! The enemy king is attacked and has no way to escape.' : 'Checkmate — your king is attacked and has no escape square.');
  else if (f.isStalemate) P('warn', 'Stalemate: the side to move has no legal moves but is not in check, so the game is a draw.');
  else if (f.isDraw) P('warn', 'The game is a draw (repetition, insufficient material or the 50-move rule).');
  if (f.castle) P('good', `Castling ${f.castle} tucks ${own} king behind a wall of pawns and brings a rook toward the centre.`);
  if (f.promotion) P('good', `The pawn reached the last rank and became a ${NAME[f.promotion]}!`);
  if (f.captured) P('attack', `Captures ${theirs} ${NAME[f.captured]} on ${f.to} (worth ${pts(VALUE[f.captured])}).`);

  // ---- Tactics ----
  if (f.fork) {
    P('attack', `Fork! The ${pieceName} attacks the ${list(f.fork.map((s) => label(bAfter.get(s)!, s)))} at the same time — only one can be saved.`);
    f.fork.forEach((s) => arrows.push({ from: f.to, to: s, color: atkColor }));
  }
  for (const p of f.pins.slice(0, 1)) {
    const front = bAfter.get(p.front)!, back = bAfter.get(p.back)!;
    P('attack', p.absolute
      ? `Pin! The ${label(front, p.front)} can't move, because that would expose the king behind it.`
      : `Pin! If the ${label(front, p.front)} moves, the ${NAME[back.type]} behind it on ${p.back} can be captured.`);
    arrows.push({ from: p.attacker, to: p.back, color: atkColor });
  }
  for (const s of f.skewers.slice(0, 1)) {
    const front = bAfter.get(s.front)!, back = bAfter.get(s.back)!;
    P('attack', `Skewer! The ${label(front, s.front)} is attacked and must move — then the ${NAME[back.type]} behind it on ${s.back} falls.`);
    arrows.push({ from: s.attacker, to: s.back, color: atkColor });
  }
  if (f.discovered.length) {
    const d = f.discovered[0];
    const by = bAfter.get(d.from)!;
    P('attack', f.discoveredCheck
      ? `Discovered check! Moving the ${pieceName} opened a line for the ${label(by, d.from)} to attack the king.`
      : `Discovered attack: moving the ${pieceName} opened a line for the ${label(by, d.from)} to hit the ${label(d.piece, d.target)}.`);
    f.discovered.slice(0, 2).forEach((x) => arrows.push({ from: x.from, to: x.target, color: atkColor }));
  }
  if (f.isCheck && !f.isMate && !f.discoveredCheck)
    P('attack', a.side === 'you' ? 'Check! Your opponent must respond to the threat on their king before doing anything else.' : 'Check! You must get your king out of danger first.');

  // ---- Attacks & defence ----
  if (!f.fork && f.attacks.length) {
    const t = f.attacks.slice(0, 2);
    P('attack', `The ${pieceName} now attacks ${theirs} ${list(t.map((x) => label(x.piece, x.square)))}${t[0].undefended ? ' — and it is undefended!' : '.'}`);
    t.forEach((x) => arrows.push({ from: f.to, to: x.square, color: atkColor }));
  }
  if (f.defends.length) {
    const d = f.defends.slice(0, 2);
    P('defend', `It also protects ${own} ${list(d.map((x) => label(x.piece, x.square)))}.`);
    d.forEach((x) => arrows.push({ from: f.to, to: x.square, color: 'blue' }));
  }
  if (f.threatsSolved.length && !f.captured)
    P('defend', `Good defence — ${own} ${label(f.threatsSolved[0].piece, f.threatsSolved[0].square)} was under attack and is now safe.`);

  // ---- Opening principles ----
  const center = f.centerControl;
  switch (f.development) {
    case 'develop':
      P('good', `Develops the ${pieceName} off the back rank${center.length ? ` and eyes the central square${center.length > 1 ? 's' : ''} ${list(center)}` : ''}. Getting pieces into play early is a key opening principle.`);
      break;
    case 'early-queen':
      P('warn', 'Bringing the queen out this early can backfire: enemy pieces can attack it while developing, gaining time.');
      break;
    case 'king-walk':
      P('warn', `Moving the king this early gives up the right to castle and leaves it more exposed.`);
      break;
    case 'repeat':
      P('warn', 'This piece already moved in the opening. Developing a new piece is usually better than moving the same one twice.');
      break;
  }
  if (f.development !== 'develop' && f.tags.includes('center')) {
    const occupies = center.includes(f.to) ? `occupies ${f.to}` : '';
    const controls = center.filter((s) => s !== f.to);
    const what = [occupies, controls.length ? `controls ${list(controls)}` : ''].filter(Boolean).join(' and ');
    P('good', `${cap(what)} — the centre is the most important area early in the game.`);
  }
  if (f.tags.includes('center') || f.development === 'develop') center.forEach((s) => highlights.push({ square: s, color: 'yellow' }));
  if (f.pawnShield) P('warn', `That pawn was shielding ${own} castled king. Moving it can create weak squares near the king.`);

  // ---- Safety ----
  if (a.side === 'you') {
    for (const h of f.hangingCreated.slice(0, 2)) {
      const by = bAfter.get(h.cheapest)!;
      P('danger', h.reason === 'undefended'
        ? `Careful: your ${label(h.piece, h.square)} can be captured by the ${label(by, h.cheapest)} and nothing defends it.`
        : `Careful: your ${label(h.piece, h.square)} can be taken by the cheaper ${label(by, h.cheapest)}.`);
      highlights.push({ square: h.square, color: 'red' });
      arrows.push({ from: h.cheapest, to: h.square, color: 'red' });
    }
    for (const h of f.threatsIgnored.slice(0, 1)) {
      P('danger', `Your ${label(h.piece, h.square)} was already under attack and is still not safe.`);
      highlights.push({ square: h.square, color: 'red' });
    }
  } else {
    // Opponent just moved: which of YOUR pieces are now in danger, and which of THEIRS are loose?
    const mineHanging = hangingPieces(bAfter, me === 'w' ? 'b' : 'w');
    for (const h of mineHanging.slice(0, 2)) {
      P('danger', `Your ${label(h.piece, h.square)} is under attack${h.reason === 'undefended' ? ' and undefended' : ' by a cheaper piece'} — protect it or move it.`);
      highlights.push({ square: h.square, color: 'red' });
    }
    for (const h of f.hangingCreated.slice(0, 1)) {
      P('idea', `Their ${label(h.piece, h.square)} is now loose — can you win it?`);
      highlights.push({ square: h.square, color: 'green' });
    }
  }

  // ---- Engine: better move & the opponent's threat ----
  let better: MoveReport['better'];
  if (['inaccuracy', 'mistake', 'blunder'].includes(verdict) && a.before.bestMove && a.before.bestMove !== a.uci) {
    const bf = facts(a.fenBefore, a.before.bestMove);
    if (bf) {
      better = { san: bf.san, uci: a.before.bestMove, why: describeBrief(bf, own as 'your' | 'their') };
      if (a.side === 'you') arrows.push({ from: bf.from, to: bf.to, color: 'gold' });
    }
  }

  let threat: MoveReport['threat'];
  let hint: MoveReport['hint'];
  const reply = a.after?.bestMove;
  if (reply && !f.isMate) {
    const rf = facts(a.fenAfter, reply);
    if (rf) {
      const oppMates = mateAfter !== null && Math.sign(mateAfter) === -sign;
      if (a.side === 'you') {
        const winsMaterial = rf.captured && (VALUE[rf.captured] >= 3 || !attackersOf(boardAfterOf(rf), rf.to, me).length);
        if (oppMates || ((verdict === 'mistake' || verdict === 'blunder') && (winsMaterial || rf.fork || rf.isCheck))) {
          threat = { san: rf.san, uci: reply, why: oppMates ? `leads to checkmate in ${Math.abs(mateAfter!)}` : describeBrief(rf, 'their') };
          arrows.push({ from: rf.from, to: rf.to, color: 'red' });
        }
      } else {
        hint = { san: rf.san, uci: reply, why: describeBrief(rf, 'your') };
        if (verdict === 'mistake' || verdict === 'blunder')
          P('idea', oppMates || (mateAfter !== null && Math.sign(mateAfter) === -sign)
            ? 'Your opponent blundered — there is a forced checkmate for you! Tap “Hint” if you get stuck.'
            : 'Your opponent made a mistake — there is a strong reply. Look for captures, checks and threats, or tap “Hint”.');
      }
    }
  }
  if (a.side === 'you' && mateAfter !== null && Math.sign(mateAfter) === -sign && !threat)
    P('danger', `Danger: your opponent now has a forced checkmate in ${Math.abs(mateAfter)}.`);

  if (!points.length) {
    P(a.side === 'you' ? 'good' : 'idea', a.side === 'you'
      ? `A quiet move: the ${pieceName} goes to ${f.to}. No immediate threats were created or allowed.`
      : `A quiet move. The ${pieceName} goes to ${f.to}; there are no direct threats against you.`);
  }

  // ---- Headline ----
  let headline: string;
  if (a.side === 'you') {
    headline = {
      checkmate: 'Checkmate — you win!',
      best: f.fork ? 'Best move — a winning fork!' : 'Best move! That was the engine’s top choice.',
      excellent: 'Excellent move!',
      good: 'Good move.',
      forced: 'The only legal move.',
      inaccuracy: 'Could be better — there was a stronger move.',
      mistake: 'Mistake — this gives your opponent chances.',
      blunder: 'Big mistake — this costs you a lot.',
    }[verdict];
  } else {
    headline = verdict === 'checkmate' ? `Opponent played ${f.san} — checkmate.`
      : verdict === 'blunder' ? `Opponent played ${f.san} — a blunder!`
      : verdict === 'mistake' ? `Opponent played ${f.san} — a mistake.`
      : `Opponent played ${f.san}.`;
  }

  return {
    ply: a.ply,
    side: a.side,
    san: f.san,
    color: me,
    verdict,
    wpLoss,
    accuracy: moveAccuracy(wpLoss),
    evalBefore,
    evalAfter,
    mateAfter,
    headline,
    points: points.slice(0, 6),
    better,
    threat,
    hint,
    arrows: dedupeArrows(arrows),
    highlights,
    tags: f.tags,
  };
}

function dedupeArrows(a: Arrow[]) {
  const seen = new Set<string>();
  return a.filter((x) => {
    const k = x.from + x.to;
    if (seen.has(k) || x.from === x.to) return false;
    seen.add(k);
    return true;
  });
}

export const fmtEval = (cp: number, mate: number | null) =>
  mate !== null ? (mate === 0 ? '#' : `M${Math.abs(mate)}`) : `${cp > 0 ? '+' : ''}${(cp / 100).toFixed(1)}`;

export const cap1 = cap;
