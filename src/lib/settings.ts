// User preferences (per browser). Applied globally: theme, board colours, coach defaults, goals.
import { useEffect, useState } from 'react';
import { readJSON, writeJSON } from './scope';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  board: 'sage' | 'slate' | 'walnut' | 'ink';
  animations: boolean;
  coachArrows: boolean;
  aiWording: boolean;
  dailyGoal: 20 | 40 | 60;
  coachDetail: 'quick' | 'detailed';
  /** Red dots on unsafe squares + a "Careful!" check before leaving a piece hanging. */
  safetyNet: boolean;
  /** The computer waits for "Continue" so there's time to read the coach. */
  pauseAfterMove: boolean;
}

const KEY = 'chessmate.settings.v1';
const DEFAULTS: Settings = { theme: 'system', board: 'sage', animations: true, coachArrows: true, aiWording: true, dailyGoal: 40, coachDetail: 'quick', safetyNet: true, pauseAfterMove: true };

let current: Settings = { ...DEFAULTS, ...readJSON<Partial<Settings>>(KEY, {}) };
const listeners = new Set<() => void>();

function apply(s: Settings) {
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', dark);
  root.dataset.board = s.board;
}
// No window while scripts/prerender.tsx writes the landing page into index.html.
if (typeof window !== 'undefined') {
  apply(current);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => apply(current));
}

export const getSettings = () => current;

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  writeJSON(KEY, current);
  apply(current);
  listeners.forEach((f) => f());
}

export function useSettings(): [Settings, (p: Partial<Settings>) => void] {
  const [s, setS] = useState(current);
  useEffect(() => {
    const f = () => setS(current);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  return [s, updateSettings];
}
