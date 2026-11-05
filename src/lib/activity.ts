// Daily XP, streaks and level — computed from real activity (games, lessons, puzzles), never stored separately.
import { loadGames } from '../game/storage';
import { loadProgress, trackProgress } from '../learn/progress';
import { loadPuzzleLog } from '../learn/puzzles';

export const XP = { game: 15, win: 5, lesson: 20, puzzle: 5 } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
export const today = () => new Date().toLocaleDateString('en-CA');

export function xpByDay(): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (d: string, v: number) => { out[d] = (out[d] ?? 0) + v; };
  for (const g of loadGames()) add(day(g.date), XP.game + (g.outcome === 'win' ? XP.win : 0));
  for (const r of Object.values(loadProgress())) add(day(r.date), XP.lesson);
  for (const p of Object.values(loadPuzzleLog())) add(day(p.date), XP.puzzle);
  return out;
}

export function streak(days = xpByDay()) {
  let n = 0;
  const d = new Date();
  if (!days[d.toLocaleDateString('en-CA')]) d.setDate(d.getDate() - 1); // today not done yet: streak still alive
  while (days[d.toLocaleDateString('en-CA')]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function learningLevel() {
  const beg = trackProgress('beginner'), mid = trackProgress('intermediate'), adv = trackProgress('advanced');
  if (mid.done === mid.total) return { name: 'Advanced', next: adv, track: 'advanced' as const };
  if (beg.done === beg.total) return { name: 'Intermediate', next: mid, track: 'intermediate' as const };
  return { name: 'Beginner', next: beg, track: 'beginner' as const };
}

/** Rough playing-strength estimate from results against the bot levels (clearly labelled as an estimate in the UI). */
const BOT_ELO = { beginner: 400, easy: 800, intermediate: 1400, advanced: 2000 } as const;
export function ratingEstimate() {
  const games = [...loadGames()].reverse();
  if (games.length < 3) return null;
  let r = 600;
  for (const g of games) {
    const opp = BOT_ELO[g.level];
    const expected = 1 / (1 + 10 ** ((opp - r) / 400));
    const score = g.outcome === 'win' ? 1 : g.outcome === 'draw' ? 0.5 : 0;
    r += 40 * (score - expected);
  }
  return Math.max(100, Math.round(r / 10) * 10);
}
