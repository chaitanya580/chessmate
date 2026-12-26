import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { arrowSquare, squareLabel } from '../src/components/boardKeys';
import { replyText, sanToWords } from '../src/coach/plain';

test('arrows move one visible square in either orientation', () => {
  const keys = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  assert.deepEqual(keys.map((k) => arrowSquare('e4', k, false)), ['e5', 'f4', 'e3', 'd4']);
  assert.deepEqual(keys.map((k) => arrowSquare('e4', k, true)), ['e3', 'd4', 'e5', 'f4']);
  assert.equal(arrowSquare('e4', 'Tab', false), null);
});

test('the cursor stops at the edges instead of wrapping or leaving the board', () => {
  for (const flipped of [false, true]) {
    const topLeft = flipped ? 'h1' : 'a8';
    const bottomRight = flipped ? 'a8' : 'h1';
    for (const k of ['ArrowLeft', 'ArrowUp']) assert.equal(arrowSquare(topLeft, k, flipped), topLeft);
    for (const k of ['ArrowRight', 'ArrowDown']) assert.equal(arrowSquare(bottomRight, k, flipped), bottomRight);
  }
});

test('square names follow the position, legal targets and checks', () => {
  const c = new Chess();
  assert.equal(squareLabel('e2', c.get('e2')), 'e2, white pawn');
  assert.equal(squareLabel('e4', c.get('e4'), { target: true }), 'e4, empty, legal move');
  c.move('e4');
  assert.equal(squareLabel('e4', c.get('e4')), 'e4, white pawn');
  c.move('e5');
  c.move('Qh5');
  c.move('Nc6');
  assert.equal(squareLabel('e5', c.get('e5'), { target: true, risky: true }), 'e5, black pawn, risky move');
  c.move('Qxe5+');
  assert.equal(squareLabel('e8', c.get('e8'), { check: c.inCheck() }), 'e8, black king, in check');
});

test('only a new opponent move is announced, including when playing Black', () => {
  const opening = { ply: 1, side: 'opponent', color: 'w', san: 'e4', from: 'e2' } as const;
  assert.equal(replyText(opening, 0), 'White pawn from e2 to e4.');
  assert.equal(replyText({ ...opening, side: 'you' }, 0), '');
  assert.equal(replyText(opening, 1), '');
  assert.equal(replyText(opening, 2), '');
  assert.equal(replyText(undefined, 1), '');
});

test('spoken replies include their origin without changing the shorter coach text', () => {
  assert.equal(sanToWords('Nxe5+'), 'knight takes on e5, check');
  assert.equal(sanToWords('Nxe5+', 'f3'), 'knight from f3 takes on e5, check');
  assert.equal(sanToWords('bxa8=N', 'b7'), 'pawn from b7 takes on a8, becomes a knight');
  assert.equal(sanToWords('Qh5#', 'd1'), 'queen from d1 to h5, checkmate');
  assert.equal(sanToWords('O-O', 'e8'), 'castles kingside');
});
