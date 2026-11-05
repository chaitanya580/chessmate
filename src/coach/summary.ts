// Post-game analysis: aggregates the per-move reports into a coach's game summary.
import type { Color } from 'chess.js';
import type { MoveReport, Verdict } from './report';
import { winPct } from '../engine/stockfish';

export interface GameSummary {
  totalMoves: number;
  accuracy: number;
  opponentAccuracy: number;
  counts: Record<Verdict, number>;
  turningPoint: { ply: number; san: string; text: string } | null;
  bestMoves: { ply: number; san: string }[];
  missed: { ply: number; san: string; better: string; why: string }[];
  strengths: string[];
  improvements: string[];
  recommendation: string;
  /** Main weakness tag, used to suggest a lesson. */
  focusTag?: string;
  evalSeries: number[]; // white POV win% after each ply
}

const STRENGTH_TAGS: Record<string, string> = {
  develop: 'You developed your knights and bishops toward the centre.',
  castle: 'You castled and kept your king safe.',
  center: 'You fought for the centre with your pawns and pieces.',
  fork: 'You spotted a fork — a great tactical eye!',
  pin: 'You used pins to restrict your opponent’s pieces.',
  skewer: 'You found a skewer.',
  'discovered-attack': 'You used a discovered attack.',
  capture: 'You took material when it was offered.',
};

const WEAKNESS_TAGS: Record<string, { text: string; rec: string }> = {
  'hung-piece': {
    text: 'Pieces were left where they could be captured for free.',
    rec: 'Before every move, ask: “After this move, can any of my pieces be taken for free?” Practise piece-safety checks.',
  },
  'ignored-threat': {
    text: 'Some threats against your pieces went unanswered.',
    rec: 'After each opponent move, ask: “What does that move attack?” Spotting threats first will save a lot of material.',
  },
  'early-queen': {
    text: 'The queen came out early and could be chased around.',
    rec: 'In the opening, develop knights and bishops first and keep the queen back until your pieces are out.',
  },
  'king-walk': {
    text: 'Your king moved early instead of castling.',
    rec: 'Aim to castle within the first 10 moves — it keeps your king safe and activates a rook.',
  },
  repeat: {
    text: 'The same piece moved several times in the opening.',
    rec: 'In the opening, try to move each piece once and get them all into play before starting an attack.',
  },
  'king-shield': {
    text: 'Pawns in front of your castled king were pushed, weakening it.',
    rec: 'Keep the three pawns in front of your castled king at home unless you have a clear reason to move them.',
  },
};

export function summarize(reports: MoveReport[], userColor: Color): GameSummary {
  const mine = reports.filter((r) => r.color === userColor);
  const theirs = reports.filter((r) => r.color !== userColor);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const counts = { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, forced: 0, checkmate: 0 } as Record<Verdict, number>;
  mine.forEach((r) => counts[r.verdict]++);

  const worst = [...mine].sort((a, b) => b.wpLoss - a.wpLoss)[0];
  const turningPoint = worst && worst.wpLoss >= 10
    ? {
        ply: worst.ply,
        san: worst.san,
        text: `Move ${Math.ceil(worst.ply / 2)}. ${worst.san} changed the game: your winning chances dropped by ${Math.round(worst.wpLoss)}%.${worst.better ? ` ${worst.better.san} was stronger — it ${worst.better.why}.` : ''}`,
      }
    : null;

  const missed = mine
    .filter((r) => r.better && (r.verdict === 'mistake' || r.verdict === 'blunder'))
    .slice(0, 5)
    .map((r) => ({ ply: r.ply, san: r.san, better: r.better!.san, why: r.better!.why }));

  const tagCount = (tag: string) => mine.filter((r) => r.tags.includes(tag) && r.wpLoss < 10).length;
  const badTagCount = (tag: string) => mine.filter((r) => r.tags.includes(tag)).length;

  const strengths: string[] = [];
  const goodCount = counts.best + counts.excellent;
  if (goodCount >= 3) strengths.push(`${goodCount} of your moves were best or excellent.`);
  for (const [tag, text] of Object.entries(STRENGTH_TAGS)) if (tagCount(tag) > 0 && strengths.length < 3) strengths.push(text);
  if (strengths.length < 3 && counts.blunder === 0) strengths.push('You avoided big blunders all game.');
  if (strengths.length < 3) strengths.push('You showed up and played — every game is practice that builds pattern recognition.');

  const weaknesses = Object.entries(WEAKNESS_TAGS)
    .map(([tag, v]) => ({ tag, ...v, n: badTagCount(tag) }))
    .filter((w) => w.n > 0)
    .sort((a, b) => b.n - a.n);
  const improvements = weaknesses.slice(0, 3).map((w) => (w.n > 1 ? `${w.text} (${w.n} times)` : w.text));
  if (improvements.length < 3 && counts.blunder + counts.mistake > 0)
    improvements.push(`${counts.blunder + counts.mistake} moves lost significant advantage — slow down on critical moves.`);
  if (improvements.length < 3 && missed.length) improvements.push('Some stronger moves were missed — look for checks, captures and threats every turn.');
  if (!improvements.length) improvements.push('Keep converting advantages — try a harder opponent next!');

  const recommendation = weaknesses[0]?.rec
    ?? (mine.length < 8
      ? 'That was a short game — play at least 10 moves to get a meaningful report. Focus on developing your knights and bishops and castling early.'
      : counts.blunder + counts.mistake > 0
      ? 'Use the “checks, captures, threats” routine before every move: look at all forcing moves for both sides first.'
      : 'Great game! Move up a difficulty level to keep improving.');

  return {
    totalMoves: Math.ceil(reports.length / 2),
    accuracy: avg(mine.map((r) => r.accuracy)),
    opponentAccuracy: avg(theirs.map((r) => r.accuracy)),
    counts,
    turningPoint,
    bestMoves: mine.filter((r) => r.verdict === 'best').map((r) => ({ ply: r.ply, san: r.san })),
    missed,
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    recommendation,
    focusTag: weaknesses[0]?.tag ?? (missed.length ? 'missed-tactic' : undefined),
    evalSeries: reports.map((r) => winPct(r.evalAfter)),
  };
}
