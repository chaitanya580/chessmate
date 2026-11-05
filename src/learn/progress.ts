// Lesson progress. Stored locally (per account scope) and mirrored to Supabase when signed in.
import { LESSONS, type Track } from './lessons';
import { hooks, readJSON, removeKey, scopedKey, writeJSON } from '../lib/scope';

export interface LessonResult { stars: number; date: string }
export type ProgressMap = Record<string, LessonResult>;
const KEY = 'chessmate.lessons.v1';

export const loadProgress = (): ProgressMap => readJSON<ProgressMap>(scopedKey(KEY), {});
export const replaceProgress = (p: ProgressMap) => writeJSON(scopedKey(KEY), p);

export function completeLesson(id: string, stars: number) {
  const all = loadProgress();
  const prev = all[id];
  all[id] = { stars: Math.max(stars, prev?.stars ?? 0), date: new Date().toISOString() };
  replaceProgress(all);
  hooks.onLessonDone(id, all[id].stars);
}

export const guestProgress = () => readJSON<ProgressMap>(KEY, {});
export const clearGuestProgress = () => removeKey(KEY);

export function nextLesson(afterId?: string) {
  const done = loadProgress();
  const start = afterId ? LESSONS.findIndex((l) => l.id === afterId) + 1 : 0;
  return LESSONS.slice(start).find((l) => !done[l.id]) ?? LESSONS.slice(start)[0] ?? null;
}

export function trackProgress(track: Track) {
  const done = loadProgress();
  const ls = LESSONS.filter((l) => l.track === track);
  return { done: ls.filter((l) => done[l.id]).length, total: ls.length };
}

export const starsFor = (mistakes: number) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);
