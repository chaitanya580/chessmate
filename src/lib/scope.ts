// Local storage is namespaced per account so two people sharing a browser never see each other's data.
// "guest" uses the original keys; a signed-in user gets `<key>.u.<userId>` as an offline cache.
import type { SavedGame } from '../game/storage';

let scope = 'guest';
const listeners = new Set<() => void>();

export const getScope = () => scope;
export const scopedKey = (base: string) => (scope === 'guest' ? base : `${base}.u.${scope}`);

export function setScope(next: string) {
  if (next === scope) return;
  scope = next;
  emitDataChange();
}

export function onDataChange(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function emitDataChange() {
  listeners.forEach((f) => f());
}

/** Set by the sync layer; storage modules call these after a local write. */
export const hooks = {
  onGameSaved: (_g: SavedGame) => {},
  onLessonDone: (_id: string, _stars: number) => {},
};

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage full or blocked */ }
}
export function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch { /* ignore */ }
}
