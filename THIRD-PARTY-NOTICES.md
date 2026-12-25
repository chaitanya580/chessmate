# Third-party notices

Work by other people that is included in this repository. npm dependencies are listed in `package.json` and keep their own licences.

| What | Where | Licence and source |
|---|---|---|
| Stockfish 16, compiled to WebAssembly by stockfish.js 16.0.0 | `public/stockfish/` | GPL-3.0 (see [LICENSE](LICENSE)). Unmodified copy from the `stockfish` npm package. Source code: [nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js) and [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish) |
| cburnett chess pieces by Colin M.L. Burnett | `src/assets/pieces.ts` | BSD, taken from [chessground](https://github.com/lichess-org/chessground) by `scripts/extract-pieces.mjs` |

The win probability and accuracy formulas in `packages/chess-move-explainer` are the ones [Lichess publishes](https://lichess.org/page/accuracy).
