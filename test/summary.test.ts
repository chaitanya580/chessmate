import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess, type Color } from 'chess.js';
import type { MoveReport } from 'chess-move-explainer';
import { summarize } from '../src/coach/summary';

type FixtureMove = Pick<MoveReport, 'san'> & Partial<Pick<MoveReport, 'verdict' | 'wpLoss' | 'accuracy' | 'evalAfter' | 'tags' | 'better'>>;

// The moves are legal, but the per-move evaluations, verdicts and coaching tags
// are hand-written inputs: these tests exercise aggregation, not Stockfish.
function game(moves: FixtureMove[], userColor: Color): MoveReport[] {
  const board = new Chess();
  let evalBefore = 0;
  return moves.map(({ san, verdict = 'best', wpLoss = 0, accuracy = 100, evalAfter = 0, tags = [], better }, i) => {
    const move = board.move(san);
    const report: MoveReport = {
      ply: i + 1, color: move.color, side: move.color === userColor ? 'you' : 'opponent',
      san: move.san, verdict, wpLoss, accuracy, evalBefore, evalAfter, mateAfter: null,
      headline: '', points: [], better, arrows: [], highlights: [], tags,
    };
    evalBefore = evalAfter;
    return report;
  });
}

const alternative = (san: string, uci: string, why: string) => ({ san, uci, why });

const mixedGame: FixtureMove[] = [
  { san: 'e4', tags: ['center'] },
  { san: 'e5', verdict: 'inaccuracy', wpLoss: 9.1, accuracy: 66, evalAfter: 100, better: alternative('c5', 'c7c5', 'fights for the centre') },
  { san: 'Nf3', verdict: 'mistake', wpLoss: 18.2, accuracy: 44, evalAfter: -100, tags: ['develop', 'ignored-threat'], better: alternative('d4', 'd2d4', 'fights for the centre') },
  { san: 'Nc6', verdict: 'blunder', wpLoss: 26.7, accuracy: 29, evalAfter: 200, tags: ['hung-piece'], better: alternative('Nf6', 'g8f6', 'develops a new piece') },
  { san: 'Bb5', verdict: 'blunder', wpLoss: 49, accuracy: 9, evalAfter: -400, tags: ['hung-piece', 'ignored-threat'], better: alternative('Bc4', 'f1c4', 'develops a new piece') },
  { san: 'a6', evalAfter: -400 },
];

const counts = { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0, forced: 0, checkmate: 0 };

test('a mixed game summarizes only the player’s moves, while the chart stays white-POV', () => {
  const white = summarize(game(mixedGame, 'w'), 'w');
  const black = summarize(game(mixedGame, 'b'), 'b');

  assert.equal(white.totalMoves, 3);
  assert.equal(white.accuracy, 51); // (100 + 44 + 9) / 3
  assert.equal(white.opponentAccuracy, 65); // (66 + 29 + 100) / 3
  assert.equal(black.accuracy, 65);
  assert.equal(black.opponentAccuracy, 51);
  assert.deepEqual(white.counts, { ...counts, best: 1, mistake: 1, blunder: 1 });
  assert.deepEqual(black.counts, { ...counts, best: 1, inaccuracy: 1, blunder: 1 });
  assert.deepEqual(white.bestMoves, [{ ply: 1, san: 'e4' }]);
  assert.deepEqual(black.bestMoves, [{ ply: 6, san: 'a6' }]);

  assert.deepEqual(white.turningPoint, {
    ply: 5, san: 'Bb5', text: 'Move 3. Bb5 changed the game: your winning chances dropped by 49%. Bc4 was stronger — it develops a new piece.',
  });
  assert.deepEqual(black.turningPoint, {
    ply: 4, san: 'Nc6', text: 'Move 2. Nc6 changed the game: your winning chances dropped by 27%. Nf6 was stronger — it develops a new piece.',
  });
  assert.deepEqual(white.missed, [
    { ply: 3, san: 'Nf3', better: 'd4', why: 'fights for the centre' },
    { ply: 5, san: 'Bb5', better: 'Bc4', why: 'develops a new piece' },
  ]);
  assert.deepEqual(black.missed, [{ ply: 4, san: 'Nc6', better: 'Nf6', why: 'develops a new piece' }]);

  assert.equal(white.focusTag, 'ignored-threat');
  assert.equal(white.improvements[0], 'Some threats against your pieces went unanswered. (2 times)');
  assert.match(white.recommendation, /What does that move attack\?/);
  assert.equal(black.focusTag, 'hung-piece');
  assert.match(black.recommendation, /can any of my pieces be taken for free\?/);
  assert.ok(white.strengths.includes('You fought for the centre with your pawns and pieces.'));
  assert.ok(!white.strengths.includes('You developed your knights and bishops toward the centre.'));

  // Independently calculated and rounded for the six hand-written centipawn scores.
  const chart = [50, 59.1, 40.9, 67.6, 18.7, 18.7];
  assert.deepEqual(white.evalSeries.map((n) => Math.round(n * 10) / 10), chart);
  assert.deepEqual(black.evalSeries, white.evalSeries);
});

test('the turning point and strength filters use the ten-percent loss boundary', () => {
  const input = game([
    { san: 'e4', verdict: 'inaccuracy', wpLoss: 9.99, accuracy: 64, tags: ['center'] },
    { san: 'e5', verdict: 'blunder', wpLoss: 50, accuracy: 8 },
    { san: 'Nf3', verdict: 'mistake', wpLoss: 10, accuracy: 64, tags: ['develop'] },
  ], 'w');
  const below = summarize(input.slice(0, 2), 'w');
  const at = summarize(input, 'w');

  assert.equal(below.turningPoint, null); // opponent’s larger loss is not ours
  assert.deepEqual(at.turningPoint, {
    ply: 3, san: 'Nf3', text: 'Move 2. Nf3 changed the game: your winning chances dropped by 10%.',
  });
  assert.ok(at.strengths.includes('You fought for the centre with your pawns and pieces.'));
  assert.ok(!at.strengths.includes('You developed your knights and bishops toward the centre.'));
  assert.deepEqual(at.missed, []); // an error without a recorded alternative is not a missed tactic
  assert.equal(at.focusTag, undefined);
  assert.match(at.improvements[0], /lost significant advantage/);
  assert.match(at.recommendation, /That was a short game/);
});

test('a game without mistakes changes advice at eight player moves', () => {
  const opening = 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3'.split(' ');
  const input = game(opening.map((san) => ({
    san, verdict: san === 'e4' ? 'excellent' : 'best',
    tags: san === 'e4' ? ['center'] : san === 'Nf3' ? ['develop'] : san === 'O-O' ? ['castle'] : [],
  })), 'w');
  const short = summarize(input.slice(0, 14), 'w');
  const clean = summarize(input, 'w');
  assert.equal(short.totalMoves, 7);
  assert.match(short.recommendation, /That was a short game/);
  assert.equal(clean.totalMoves, 8);
  assert.equal(clean.accuracy, 100);
  assert.equal(clean.opponentAccuracy, 100);
  assert.deepEqual(clean.counts, { ...counts, best: 7, excellent: 1 });
  assert.equal(clean.turningPoint, null);
  assert.deepEqual(clean.missed, []);
  assert.equal(clean.focusTag, undefined);
  assert.equal(clean.strengths.length, 3);
  assert.equal(clean.strengths[0], '8 of your moves were best or excellent.');
  assert.deepEqual(clean.improvements, ['Keep converting advantages — try a harder opponent next!']);
  assert.equal(clean.recommendation, 'Great game! Move up a difficulty level to keep improving.');

  const lateMistake = { ...input[14], verdict: 'mistake' as const, wpLoss: 15, accuracy: 50, better: alternative('d4', 'd2d4', 'fights for the centre') };
  const dirty = summarize([...input.slice(0, 14), lateMistake], 'w');
  assert.equal(dirty.accuracy, 93.75);
  assert.equal(dirty.focusTag, 'missed-tactic');
  assert.match(dirty.recommendation, /checks, captures, threats/);
});

test('a single move handles the missing side without a non-finite accuracy', () => {
  const white = summarize(game([{ san: 'e4', evalAfter: 0 }], 'w'), 'w');
  const black = summarize(game([{ san: 'e4', evalAfter: 0 }], 'b'), 'b');

  assert.equal(white.totalMoves, 1);
  assert.equal(white.accuracy, 100);
  assert.equal(white.opponentAccuracy, 0);
  assert.equal(black.totalMoves, 1);
  assert.equal(black.accuracy, 0);
  assert.equal(black.opponentAccuracy, 100);
  assert.deepEqual(white.counts, { ...counts, best: 1 });
  assert.deepEqual(black.counts, counts);
  assert.deepEqual(white.bestMoves, [{ ply: 1, san: 'e4' }]);
  assert.deepEqual(black.bestMoves, []);
  for (const summary of [white, black]) {
    assert.equal(summary.turningPoint, null);
    assert.deepEqual(summary.missed, []);
    assert.deepEqual(summary.evalSeries, [50]);
    assert.match(summary.recommendation, /That was a short game/);
  }
});
