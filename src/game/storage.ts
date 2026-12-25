// Game history. Stored locally (per account scope) and mirrored to Supabase when signed in.
import type { Color } from 'chess.js';
import type { MoveReport } from 'chess-move-explainer';
import type { GameSummary } from '../coach/summary';
import type { Level } from '../coach/bot';
import { hooks, readJSON, removeKey, scopedKey, writeJSON } from '../lib/scope';

export interface SavedPly { san: string; uci: string; fenBefore: string; fenAfter: string; report?: MoveReport }
export interface SavedGame {
  id: string;
  date: string;
  userColor: Color;
  level: Level;
  outcome: 'win' | 'loss' | 'draw';
  resultText: string;
  pgn: string;
  plies: SavedPly[];
  summary: GameSummary;
}

const KEY = 'chessmate.games.v1';
const MAX = 50;

export const loadGames = (): SavedGame[] => readJSON<SavedGame[]>(scopedKey(KEY), []);

export function replaceGames(games: SavedGame[]) {
  const sorted = [...games].sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX);
  writeJSON(scopedKey(KEY), sorted);
}

export function saveGame(g: SavedGame) {
  replaceGames([g, ...loadGames().filter((x) => x.id !== g.id)]);
  hooks.onGameSaved(g);
}

export const getGame = (id: string) => loadGames().find((g) => g.id === id) ?? null;

export const guestGames = () => readJSON<SavedGame[]>(KEY, []);
export const clearGuestGames = () => removeKey(KEY);
