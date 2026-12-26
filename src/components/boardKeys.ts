import type { Piece, Square } from 'chess.js';
import { fileRank, NAME, toSq } from 'chess-move-explainer';

export function arrowSquare(square: Square, key: string, flipped: boolean): Square | null {
  const [file, rank] = fileRank(square);
  const step = flipped ? -1 : 1;
  const dx = key === 'ArrowRight' ? step : key === 'ArrowLeft' ? -step : 0;
  const dy = key === 'ArrowUp' ? step : key === 'ArrowDown' ? -step : 0;
  if (!dx && !dy) return null;
  const f = file + dx, r = rank + dy;
  return f < 0 || f > 7 || r < 0 || r > 7 ? square : toSq(f, r);
}

export function squareLabel(square: Square, piece: Piece | undefined, state: { target?: boolean; risky?: boolean; check?: boolean } = {}) {
  const occupant = piece ? `${piece.color === 'w' ? 'white' : 'black'} ${NAME[piece.type]}` : 'empty';
  const hint = state.risky ? ', risky move' : state.target ? ', legal move' : '';
  return `${square}, ${occupant}${state.check ? ', in check' : ''}${hint}`;
}
