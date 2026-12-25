// Tests run against dist/, the same files that npm users get.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { MATE_CP, boardOf, buildReport, computeFacts, describeBrief, fmtEval, hangInfo, inspectPiece, mateToCp, moveAccuracy, winPct } from '../dist/index.js';

const START = new Chess().fen();
const play = (fen, uci) => computeFacts(fen, { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
const evaluation = (fen, cp, bestMove = null, mate = null) => ({ fen, depth: 10, lines: [{ cp, mate, pv: [] }], bestMove });
function report(fenBefore, uci, { before = 0, after = 0, best = null, reply = null, side = 'you', ...rest } = {}) {
  const c = new Chess(fenBefore);
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return buildReport({
    ply: 1, side, fenBefore, fenAfter: c.fen(), uci,
    before: evaluation(fenBefore, before, best),
    after: c.isGameOver() ? null : evaluation(c.fen(), after, reply),
    ...rest,
  });
}
const text = (r) => r.points.map((p) => p.text).join('\n');

test('illegal moves: null from computeFacts, a clear error from buildReport', () => {
  assert.equal(play(START, 'e2e5'), null);
  assert.throws(
    () => buildReport({ ply: 1, side: 'you', fenBefore: START, fenAfter: START, uci: 'e2e5', before: evaluation(START, 0), after: null }),
    /Illegal move e2e5/,
  );
});

test('opening principles: centre, development, castling, early queen, moving twice', () => {
  assert.deepEqual(play(START, 'e2e4').centerControl.sort(), ['d5', 'e4']);
  assert.equal(play(START, 'g1f3').development, 'develop');
  assert.equal(play('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 2 3', 'd1h5').development, 'early-queen');
  const castle = play('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'e1g1');
  assert.equal(castle.castle, 'kingside');
  assert.equal(castle.development, 'castle');
  const twice = computeFacts('rnbqkbnr/ppp1pppp/3p4/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 2', { from: 'f3', to: 'd4' }, ['f3']);
  assert.equal(twice.development, 'repeat');
});

test('fork: a knight checks the king and hits the queen', () => {
  const f = play('3qk3/8/8/3N4/8/8/8/4K3 w - - 0 20', 'd5c7');
  assert.equal(f.fork, null, 'the queen can capture on c7, so this is not a working fork');
  const g = play('q3k3/8/8/3N4/8/8/8/4K3 w - - 0 20', 'd5c7');
  assert.deepEqual([...g.fork].sort(), ['a8', 'e8']);
  assert.equal(g.isCheck, true);
  assert.equal(describeBrief(g, 'your'), 'forks the king and queen and saves your knight on d5');
});

test('pin and skewer', () => {
  const pin = play('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 20', 'f1b5');
  assert.equal(pin.pins[0].front, 'c6');
  assert.equal(pin.pins[0].absolute, true);
  const skewer = play('4q3/8/8/4k3/8/8/8/R5K1 w - - 0 20', 'a1e1');
  assert.equal(skewer.skewers[0].front, 'e5');
  assert.equal(skewer.skewers[0].back, 'e8');
});

test('discovered check', () => {
  const f = play('4k3/8/8/8/4N3/8/8/4R1K1 w - - 0 20', 'e4c5');
  assert.equal(f.discoveredCheck, true);
  assert.equal(f.discovered[0].from, 'e1');
});

test('hanging pieces: created, solved and ignored', () => {
  const hung = play('3qk3/8/8/8/8/2N5/8/4K3 w - - 0 20', 'c3d5');
  assert.deepEqual(hung.hangingCreated.map((h) => [h.square, h.reason, h.cheapest]), [['d5', 'undefended', 'd8']]);
  const danger = '3qk3/8/8/3N4/8/8/8/4K3 w - - 0 20';
  assert.deepEqual(play(danger, 'd5c3').threatsSolved, [{ square: 'd5', piece: 'n' }]);
  assert.deepEqual(play(danger, 'e1f1').threatsIgnored.map((h) => h.square), ['d5']);
});

test('hanging pieces: a pinned knight or pawn cannot recapture off its pin line', () => {
  for (const [fen, defender] of [
    ['k3rr2/8/8/8/5P2/8/4N3/4K3 b - - 0 1', 'e2'],
    ['k3rr2/8/8/8/5P2/4P3/8/4K3 b - - 0 1', 'e3'],
  ]) {
    const c = new Chess(fen);
    const b = boardOf(c);
    assert.deepEqual(inspectPiece(fen, 'f4').defendedBy, [defender], 'geometric control is unchanged');
    c.move({ from: 'f8', to: 'f4' });
    assert.throws(() => c.move({ from: defender, to: 'f4' }));
    assert.deepEqual(hangInfo(b, 'f4'), {
      square: 'f4', piece: 'p', attackers: ['f8'], defenders: [], reason: 'undefended', cheapest: 'f8',
    });
  }
  const unpinned = new Chess('k4r2/8/8/8/5P2/8/4N3/4K3 b - - 0 1');
  assert.equal(hangInfo(boardOf(unpinned), 'f4'), null);
  unpinned.move({ from: 'f8', to: 'f4' });
  assert.equal(unpinned.move({ from: 'e2', to: 'f4' }).san, 'Nxf4');
});

test('hanging pieces: a pinned attacker can capture on the pin ray but not off it', () => {
  const off = new Chess('4k3/4n3/8/5P2/8/8/8/K3R3 b - - 0 1');
  assert.throws(() => off.move({ from: 'e7', to: 'f5' }));
  assert.equal(hangInfo(boardOf(off), 'f5'), null);
  for (const [fen, from, to] of [
    ['4k3/4r3/8/8/8/8/8/K3R3 b - - 0 1', 'e7', 'e1'],
    ['k7/8/8/8/8/4b3/3P4/2K5 w - - 0 1', 'd2', 'e3'],
  ]) {
    const c = new Chess(fen);
    assert.equal(hangInfo(boardOf(c), to)?.cheapest, from);
    assert.equal(c.move({ from, to }).to, to);
  }
});

test('hanging pieces: a recapture along a resulting pin or after its release is legal', () => {
  for (const [fen, attacker, target, defender] of [
    ['k3r3/8/8/8/8/4P3/4R3/4K3 b - - 0 1', 'e8', 'e3', 'e2'],
    ['k7/8/8/4r2N/8/8/4B3/4K3 b - - 0 1', 'e5', 'h5', 'e2'],
  ]) {
    const c = new Chess(fen);
    assert.equal(hangInfo(boardOf(c), target), null);
    c.move({ from: attacker, to: target });
    assert.equal(c.move({ from: defender, to: target }).to, target);
  }
  const revealed = new Chess('k3r3/8/8/8/4n3/6P1/4N3/4K3 b - - 0 1');
  const revealedBoard = boardOf(revealed);
  revealed.move({ from: 'e4', to: 'g3' });
  assert.throws(() => revealed.move({ from: 'e2', to: 'g3' }));
  assert.equal(hangInfo(revealedBoard, 'g3')?.reason, 'undefended', 'a capture can reveal a pin');
  const c = new Chess('k6q/8/8/4r2N/8/8/4B3/4K3 b - - 0 1');
  const b = boardOf(c);
  const snapshot = [...b];
  c.move({ from: 'e5', to: 'h5' });
  assert.equal(c.move({ from: 'e2', to: 'h5' }).san, 'Bxh5');
  c.undo(); c.undo();
  c.move({ from: 'h8', to: 'h5' });
  assert.throws(() => c.move({ from: 'e2', to: 'h5' }));
  // The cheaper rook releases the pin, but the queen has an undefended capture.
  assert.deepEqual(hangInfo(b, 'h5'), {
    square: 'h5', piece: 'n', attackers: ['h8', 'e5'], defenders: [], reason: 'undefended', cheapest: 'h8',
  });
  assert.deepEqual([...b], snapshot, 'hypothetical captures do not mutate the input board');
});

test('hanging pieces: pinned pieces still control a square against the opposing king', () => {
  const c = new Chess('4r3/8/8/5k2/5P2/8/4N3/4K3 b - - 0 1');
  assert.deepEqual(inspectPiece(c.fen(), 'f4').defendedBy, ['e2']);
  assert.throws(() => c.move({ from: 'f5', to: 'f4' }));
  assert.equal(hangInfo(boardOf(c), 'f4'), null);
});

test('en passant names the square the captured pawn stood on', () => {
  const fen = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3';
  const f = play(fen, 'e5f6');
  assert.equal(f.captured, 'p');
  assert.equal(f.capturedOn, 'f5');
  assert.match(text(report(fen, 'e5f6')), /pawn on f5/);
  assert.equal(play(START, 'e2e4').capturedOn, undefined);
});

test('promotion, checkmate and stalemate', () => {
  assert.equal(play('8/P6k/8/8/8/8/8/K7 w - - 0 50', 'a7a8q').promotion, 'q');
  const mateFen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 30';
  const mate = report(mateFen, 'a1a8', { best: 'a1a8' });
  assert.equal(mate.verdict, 'checkmate');
  assert.equal(mate.evalAfter, MATE_CP);
  assert.equal(play('7k/8/6K1/8/8/8/5Q2/8 w - - 0 60', 'f2f7').isStalemate, true);
});

test('verdicts follow the win probability lost, for both colours', () => {
  assert.equal(report(START, 'e2e4', { before: 30, after: 30, best: 'e2e4' }).verdict, 'best');
  assert.equal(report(START, 'g1f3', { before: 30, after: 25, best: 'e2e4' }).verdict, 'excellent');
  const bad = report(START, 'g2g4', { before: 30, after: -400, best: 'e2e4' });
  assert.equal(bad.verdict, 'blunder');
  assert.equal(bad.better.san, 'e4');
  const black = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  assert.equal(report(black, 'g7g5', { before: 30, after: 500, best: 'e7e5' }).verdict, 'blunder');
  assert.equal(report(black, 'e7e5', { before: 30, after: -500, best: 'c7c5' }).verdict, 'excellent');
});

test('a hint prompt appears only when one is given', () => {
  const args = { side: 'opponent', before: 30, after: -500, reply: 'e7e5' };
  assert.doesNotMatch(text(report(START, 'g2g4', args)), /Hint/);
  assert.match(text(report(START, 'g2g4', { ...args, hintPrompt: 'Press Hint.' })), /Press Hint\./);
});

test('moves from 40 random games give a report whose squares hold pieces', () => {
  let seed = 7;
  const rand = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let g = 0; g < 40; g++) {
    const c = new Chess();
    for (let i = 0; i < 60 && !c.isGameOver(); i++) {
      const fen = c.fen();
      const moves = c.moves({ verbose: true });
      for (const m of [0, 1, 2].map(() => moves[rand(moves.length)])) {
        const r = report(fen, m.from + m.to + (m.promotion ?? ''), { side: i % 2 ? 'you' : 'opponent' });
        assert.ok(r.points.length > 0 && r.headline);
        assert.doesNotMatch(text(r), /undefined|null|NaN/);
        const after = new Chess(m.after);
        for (const a of r.arrows) assert.ok(a.color === 'gold' || after.get(a.from), `${m.san}: arrow from empty ${a.from}`);
      }
      c.move(moves[rand(moves.length)]);
    }
  }
});

test('piece inspector and number helpers', () => {
  assert.deepEqual(inspectPiece(START, 'b1').controls.sort(), ['a3', 'c3', 'd2']);
  assert.equal(inspectPiece(START, 'e4'), null);
  assert.equal(winPct(0), 50);
  assert.ok(moveAccuracy(0) > 99 && moveAccuracy(100) < 1);
  assert.equal(mateToCp(2), MATE_CP - 20);
  assert.equal(mateToCp(-2), -MATE_CP + 20);
  assert.equal(fmtEval(130, null), '+1.3');
  assert.equal(fmtEval(0, -3), 'M3');
});
