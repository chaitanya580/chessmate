// Puzzle pool: verified tactics from the lessons + positions where YOU went wrong in your own games.
import type { PieceSymbol } from 'chess.js';
import { LESSONS } from './lessons';
import type { Goal } from './goals';
import { loadGames } from '../game/storage';
import { readJSON, scopedKey, writeJSON } from '../lib/scope';

export interface Puzzle {
  id: string;
  source: 'tactics' | 'my-games';
  theme: string;
  prompt: string;
  fen: string;
  goals?: Goal[];
  piece?: PieceSymbol;
  /** One known solution (for hints). Goal-based puzzles accept any move meeting the goals. */
  solution: string;
  context?: string;
}

const THEME: Partial<Record<Goal, string>> = {
  fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discovered: 'Discovered attack', mate: 'Checkmate', 'win-material': 'Win material',
};
const PROMPT: Partial<Record<Goal, string>> = {
  fork: 'Find the fork.', pin: 'Pin a piece.', skewer: 'Find the skewer.', discovered: 'Unleash a discovered attack.',
  mate: 'Checkmate in one.', 'win-material': 'Win material with a safe capture.',
};

export function tacticPuzzles(solutionsFor: (fen: string, goals: Goal[], piece?: PieceSymbol) => string[]): Puzzle[] {
  const out: Puzzle[] = [];
  for (const l of LESSONS) {
    l.steps.forEach((s, i) => {
      if (s.kind !== 'move' || !s.goals) return;
      const g = s.goals.find((x) => THEME[x]);
      if (!g) return;
      const sol = solutionsFor(s.fen, s.goals, s.piece)[0];
      if (!sol) return;
      out.push({ id: `t:${l.id}:${i}`, source: 'tactics', theme: THEME[g]!, prompt: PROMPT[g]!, fen: s.fen, goals: s.goals, piece: s.piece, solution: sol, context: `From the “${l.title}” lesson` });
    });
  }
  return out;
}

export function gamePuzzles(): Puzzle[] {
  const out: Puzzle[] = [];
  for (const g of loadGames()) {
    g.plies.forEach((p, i) => {
      const r = p.report;
      if (!r || r.side !== 'you' || !r.better || (r.verdict !== 'mistake' && r.verdict !== 'blunder')) return;
      out.push({
        id: `g:${g.id}:${i + 1}`,
        source: 'my-games',
        theme: r.verdict === 'blunder' ? 'Your blunder' : 'Your mistake',
        prompt: `You played ${r.san} here. Find the stronger move.`,
        fen: p.fenBefore,
        solution: r.better.uci,
        context: `Move ${Math.ceil(r.ply / 2)} of your game on ${new Date(g.date).toLocaleDateString()}`,
      });
    });
  }
  return out;
}

export interface PuzzleResult { date: string; firstTry: boolean }
const KEY = 'chessmate.puzzles.v1';
export const loadPuzzleLog = () => readJSON<Record<string, PuzzleResult>>(scopedKey(KEY), {});
export function logPuzzle(id: string, firstTry: boolean) {
  const all = loadPuzzleLog();
  if (!all[id]) all[id] = { date: new Date().toISOString(), firstTry };
  writeJSON(scopedKey(KEY), all);
}
