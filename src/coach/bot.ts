// A human-like computer opponent. Instead of always playing Stockfish's top move, weaker levels sample
// from the engine's candidate lines (and sometimes play a "natural looking" but unchecked move),
// so beginners face realistic mistakes they can learn to punish.
import { Chess } from 'chess.js';
import type { Analysis } from 'chess-move-explainer';

export type Level = 'beginner' | 'easy' | 'intermediate' | 'advanced';

export const LEVELS: Record<Level, { label: string; blurb: string; elo: string; random: number; temp: number }> = {
  beginner: { label: 'Beginner', blurb: 'Makes plenty of mistakes', elo: '~400', random: 0.35, temp: 320 },
  easy: { label: 'Easy', blurb: 'Misses tactics now and then', elo: '~800', random: 0.14, temp: 140 },
  intermediate: { label: 'Intermediate', blurb: 'Solid, occasional slips', elo: '~1400', random: 0.03, temp: 40 },
  advanced: { label: 'Advanced', blurb: 'Plays the engine’s best', elo: '2000+', random: 0, temp: 0 },
};

export function chooseBotMove(fen: string, analysis: Analysis, level: Level): string | null {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (!legal.length) return null;
  const cfg = LEVELS[level];
  const whiteToMove = chess.turn() === 'w';

  if (Math.random() < cfg.random) {
    // "Human" impulse move: captures and checks look tempting; development is natural.
    const weights = legal.map((m) => {
      let w = 1;
      if (m.captured) w += 2.5;
      if (m.san.includes('+')) w += 1.5;
      if ((m.piece === 'n' || m.piece === 'b') && (m.from[1] === '1' || m.from[1] === '8')) w += 1.2;
      if (m.piece === 'p' && 'de'.includes(m.from[0])) w += 0.8;
      if (m.piece === 'k' && !m.san.startsWith('O-O')) w *= 0.3;
      return w;
    });
    return pick(legal.map((m) => m.lan), weights);
  }

  const lines = analysis.lines.filter((l) => l.pv[0]);
  if (!lines.length) return analysis.bestMove ?? legal[0].lan;
  if (cfg.temp === 0 || lines.length === 1) return lines[0].pv[0];
  const scores = lines.map((l) => (whiteToMove ? l.cp : -l.cp));
  const top = Math.max(...scores);
  const weights = scores.map((s) => Math.exp((s - top) / cfg.temp));
  return pick(lines.map((l) => l.pv[0]), weights);
}

function pick<T>(items: T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
