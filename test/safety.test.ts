import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { moveRisk } from '../src/coach/safety';

function play(setup: string, san: string) {
  const board = new Chess();
  for (const move of setup.split(' ')) board.move(move);
  const move = board.move(san);
  return { board, move, risk: moveRisk(move.before, move.from, move.to) };
}

test('moveRisk warns when a knight can be taken for free', () => {
  const { board, risk } = play('Nf3 e5', 'Nh4');
  assert.equal(board.move('Qxh4').captured, 'n');
  assert.ok(!board.moves({ verbose: true }).some((m) => m.to === 'h4'));
  assert.match(risk ?? '', /knight/);
});

test('moveRisk allows a fair trade of a bishop for a knight', () => {
  const { board, move, risk } = play('e4 e5 Nf3 Nc6 Bb5 Nf6', 'Bxc6');
  assert.equal(move.captured, 'n');
  assert.equal(board.move('dxc6').captured, 'b');
  assert.equal(risk, null);
});

test('moveRisk stays quiet when checkmate leaves a bishop undefended', () => {
  const { board, risk } = play('f3 e5 Nc3 Bc5 Nd5 Bb6 a3 c6 a4 a6 g4', 'Qh4#');
  assert.ok(board.isCheckmate());
  assert.equal(risk, null);
});

test('moveRisk ignores the loss of just a pawn', () => {
  const { board, risk } = play('e4 e5', 'f4');
  assert.deepEqual(board.moves().filter((m) => m.includes('x')), ['exf4']);
  assert.equal(risk, null);
});
