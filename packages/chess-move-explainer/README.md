# chess-move-explainer

Explains a chess move in plain English, for apps that teach beginners.

It finds what a move attacks and defends, forks, pins, skewers, discovered attacks, hanging pieces and opening principles. With engine scores it also gives a verdict, a better move, and arrows and highlights for your board. It uses the rules of the board, not a language model.

```bash
npm install chess-move-explainer chess.js
```

## What does this move do?

No engine needed.

```js
import { computeFacts, describeBrief } from 'chess-move-explainer';

const facts = computeFacts('q3k3/8/8/3N4/8/8/8/4K3 w - - 0 20', { from: 'd5', to: 'c7' });

facts.fork;                    // ['e8', 'a8']
describeBrief(facts, 'your');  // 'forks the king and queen and saves your knight on d5'
```

`computeFacts` returns `null` for an illegal move.

## Was it a good move?

Pass engine results for the positions before and after the move. Any UCI engine works. Scores are in centipawns **from White's point of view**.

```js
import { buildReport } from 'chess-move-explainer';

const report = buildReport({
  ply: 1,
  side: 'you',                 // or 'opponent'
  fenBefore, fenAfter,
  uci: 'g2g4',
  before: { fen: fenBefore, depth: 13, bestMove: 'e2e4', lines: [{ cp: 30, mate: null, pv: ['e2e4'] }] },
  after:  { fen: fenAfter,  depth: 13, bestMove: 'e7e5', lines: [{ cp: -120, mate: null, pv: ['e7e5'] }] },
});

report.verdict;     // 'mistake'
report.better.san;  // 'e4'
report.points;      // [{ kind, text }, ...] explanations in plain English
report.arrows;      // [{ from, to, color }, ...]
```

Pass `after: null` when the move ended the game.

## Also included

| Function | What it gives you |
|---|---|
| `inspectPiece(fen, square)` | What one piece controls, attacks and defends, and whether it is hanging |
| `hangingPieces(board, color)` | Pieces that can be won, most valuable first |
| `lineTactics(board, color)` | Pins and skewers |
| `boardFromFen(fen)` | The board used by the functions above |
| `winPct(cp)`, `moveAccuracy(loss)` | Win probability and accuracy, using the formulas Lichess publishes |

## Limits

- Tactics use board geometry and a shallow capture/recapture estimate. Hanging-piece checks exclude attackers that must break an absolute pin to capture, and check defenders for pins after each possible capture, since the capture can create or release a pin. Pinned pieces still control squares geometrically. This is not a full legal-move or exchange search: a piece reported as hanging may be protected by a deeper tactic.
- Explanations are in English only.

MIT licensed. Made for [ChessMate](https://chessmate-gold.vercel.app).
