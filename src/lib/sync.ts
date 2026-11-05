// Cloud sync. On sign-in: guest progress moves into the account, then the account's games and
// lessons are pulled down into a per-user local cache. Afterwards every save is pushed immediately.
import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { emitDataChange, getScope, hooks, setScope } from './scope';
import { clearGuestGames, guestGames, loadGames, replaceGames, type SavedGame } from '../game/storage';
import { clearGuestProgress, guestProgress, loadProgress, replaceProgress, type ProgressMap } from '../learn/progress';

export type SyncStatus = 'guest' | 'syncing' | 'synced' | 'error';
let status: SyncStatus = 'guest';
let lastError = '';
const statusListeners = new Set<() => void>();
const setStatus = (s: SyncStatus, err = '') => {
  status = s;
  lastError = err;
  statusListeners.forEach((f) => f());
};
export const getSyncStatus = () => ({ status, lastError });
export function onSyncStatus(fn: () => void) {
  statusListeners.add(fn);
  return () => { statusListeners.delete(fn); };
}

const toRow = (g: SavedGame) => ({
  client_id: g.id,
  played_at: g.date,
  user_color: g.userColor,
  level: g.level,
  outcome: g.outcome,
  result_text: g.resultText,
  pgn: g.pgn,
  accuracy: Number.isFinite(g.summary.accuracy) ? g.summary.accuracy : null,
  data: { plies: g.plies, summary: g.summary },
});

interface GameRow {
  client_id: string; played_at: string; user_color: 'w' | 'b'; level: SavedGame['level'];
  outcome: SavedGame['outcome']; result_text: string; pgn: string; data: { plies: SavedGame['plies']; summary: SavedGame['summary'] };
}
const fromRow = (r: GameRow): SavedGame => ({
  id: r.client_id, date: r.played_at, userColor: r.user_color, level: r.level, outcome: r.outcome,
  resultText: r.result_text, pgn: r.pgn, plies: r.data.plies, summary: r.data.summary,
});

async function pushGames(games: SavedGame[]) {
  if (!supabase || !games.length) return;
  const { error } = await supabase.from('games').upsert(games.map(toRow), { onConflict: 'user_id,client_id', ignoreDuplicates: true });
  if (error) throw error;
}

async function pushLessons(p: ProgressMap) {
  const rows = Object.entries(p).map(([lesson_id, r]) => ({ lesson_id, stars: r.stars, completed_at: r.date }));
  if (!supabase || !rows.length) return;
  const { error } = await supabase.from('lesson_progress').upsert(rows, { onConflict: 'user_id,lesson_id' });
  if (error) throw error;
}

let inFlight: Promise<void> | null = null;

export function syncAccount(user: User) {
  if (!supabase) return Promise.resolve();
  if (getScope() === user.id && status === 'synced') return Promise.resolve();
  if (inFlight) return inFlight;
  inFlight = (async () => {
    setStatus('syncing');
    // Take guest data before switching scope, so it can move into the account.
    const gGames = guestGames();
    const gLessons = guestProgress();
    setScope(user.id);
    try {
      // 1. Upload guest data + anything this device cached for the user but never pushed
      await pushGames([...gGames, ...loadGames()]);
      await pushLessons({ ...loadProgress(), ...gLessons });

      // 2. Pull the account's data
      const [games, lessons] = await Promise.all([
        supabase!.from('games').select('client_id, played_at, user_color, level, outcome, result_text, pgn, data').order('played_at', { ascending: false }).limit(50),
        supabase!.from('lesson_progress').select('lesson_id, stars, completed_at'),
      ]);
      if (games.error) throw games.error;
      if (lessons.error) throw lessons.error;

      replaceGames((games.data as GameRow[]).map(fromRow));
      const progress: ProgressMap = {};
      for (const r of lessons.data) progress[r.lesson_id] = { stars: r.stars, date: r.completed_at };
      replaceProgress(progress);

      // 3. Guest data now lives in the account
      clearGuestGames();
      clearGuestProgress();
      setStatus('synced');
    } catch (e) {
      setStatus('error', e instanceof Error ? e.message : String(e));
    } finally {
      inFlight = null;
      emitDataChange();
    }
  })();
  return inFlight;
}

export function signedOut() {
  setScope('guest');
  setStatus('guest');
}

// Push every new local save straight to the cloud while signed in.
hooks.onGameSaved = (g) => {
  if (getScope() === 'guest') return;
  pushGames([g]).then(() => setStatus('synced'), (e) => setStatus('error', String(e?.message ?? e)));
};
hooks.onLessonDone = (id, stars) => {
  if (getScope() === 'guest') return;
  pushLessons({ [id]: { stars, date: new Date().toISOString() } }).then(() => setStatus('synced'), (e) => setStatus('error', String(e?.message ?? e)));
};
