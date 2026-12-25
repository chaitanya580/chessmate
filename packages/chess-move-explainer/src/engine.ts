// The engine numbers the explainer needs. Any UCI engine works, as long as scores are from White's point of view.

export interface EngineLine {
  /** Centipawns from White's point of view (mate scores are mapped to ±(10000 - plies)). */
  cp: number;
  /** Moves to mate from White's point of view (positive = White mates), or null. */
  mate: number | null;
  pv: string[]; // UCI moves
}

export interface Analysis {
  fen: string;
  depth: number;
  lines: EngineLine[]; // best first
  bestMove: string | null;
}

export const MATE_CP = 10000;

export function mateToCp(mate: number) {
  return mate > 0 ? MATE_CP - mate * 10 : -MATE_CP - mate * 10;
}

/** Win probability (0-100) for a centipawn score from the mover's perspective (Lichess model). */
export function winPct(cp: number) {
  const c = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}
