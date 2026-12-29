import { ArrowRight, ChevronRight, Cloud, Flame, MessageCircle, Puzzle, ScanSearch, Swords, Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { Badge, Button, ProgressBar, ProgressRing, cx } from '../ui/primitives';
import { LineChart } from '../ui/charts';
import { loadGames } from '../game/storage';
import { LESSONS, LESSON_FOR_TAG, lessonById } from '../learn/lessons';
import { loadProgress, nextLesson } from '../learn/progress';
import { iconFor } from '../learn/icons';
import { gamePuzzles, loadPuzzleLog } from '../learn/puzzles';
import { XP, learningLevel, ratingEstimate, streak, today, xpByDay } from '../lib/activity';
import { useSettings } from '../lib/settings';
import { LEVELS } from '../coach/bot';
import type { AuthApi } from '../lib/auth';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function HomePage({ go, auth, onSignUp }: { go: (p: string) => void; auth: AuthApi; onSignUp: () => void }) {
  const [settings] = useSettings();
  const games = loadGames();
  const progress = loadProgress();
  const days = xpByDay();
  const xp = days[today()] ?? 0;
  const s = streak(days);
  const level = learningLevel();
  const next = nextLesson();
  const done = LESSONS.filter((l) => progress[l.id]).length;
  const rating = ratingEstimate();
  const focus = games[0]?.summary.focusTag;
  const rec = focus && LESSON_FOR_TAG[focus] ? lessonById(LESSON_FOR_TAG[focus]) : null;
  const solved = loadPuzzleLog();
  const myPuzzles = gamePuzzles().filter((p) => !solved[p.id]).length;
  const NextIcon = next ? iconFor(next.id) : Swords;
  const name = auth.user ? auth.displayName : '';
  const goalPct = xp / settings.dailyGoal;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <div className="text-sm text-muted">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
        <h1 className="display mt-1 text-3xl">{greeting()}{name ? `, ${name}` : ''}.</h1>
        <p className="mt-1 text-muted">{games.length || done ? `You’re at ${level.name} level. Here’s where to pick up.` : 'Welcome to ChessMate. Start with your first lesson — it takes about three minutes.'}</p>
      </motion.div>

      {/* Primary: continue learning + daily goal */}
      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {next && (
          <button onClick={() => go(`/learn/${next.id}`)} className="group relative overflow-hidden rounded-3xl bg-ink p-6 text-left text-bg md:p-8">
            <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-lime/20 blur-2xl" />
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.08em] opacity-70">{done ? 'Continue learning' : 'Start learning'} · {level.name}</div>
            <div className="mt-5 flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-lime text-[rgb(28,30,27)]"><NextIcon size={26} /></span>
              <div className="min-w-0">
                <div className="text-xl font-semibold">{next.title}</div>
                <div className="text-sm opacity-70">{next.blurb} · {next.steps.length} steps</div>
              </div>
            </div>
            <div className="mt-6 flex items-center gap-4">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg/15">
                <motion.div className="h-full rounded-full bg-lime" initial={{ width: 0 }} animate={{ width: `${(level.next.done / level.next.total) * 100}%` }} />
              </div>
              <span className="text-xs tabular-nums opacity-70">{level.next.done}/{level.next.total} in {level.name}</span>
            </div>
            <span className="mt-6 inline-flex items-center gap-2 rounded-xl bg-bg px-4 py-2.5 text-sm font-medium text-ink transition group-hover:gap-3">
              {done ? 'Continue lesson' : 'Start first lesson'} <ArrowRight size={16} />
            </span>
          </button>
        )}

        <div className="surface flex flex-col p-6">
          <div className="flex items-center justify-between">
            <div className="eyebrow">Daily goal</div>
            <Badge tone={s ? 'learn' : 'neutral'}><Flame size={12} />{s} day{s === 1 ? '' : 's'}</Badge>
          </div>
          <div className="mt-4 flex items-center gap-5">
            <ProgressRing value={goalPct} size={96} stroke={9} label={`${xp} of ${settings.dailyGoal} XP today`}>
              <div className="text-center">
                <div className="text-xl font-semibold tabular-nums">{xp}</div>
                <div className="text-[10px] text-muted">/ {settings.dailyGoal} XP</div>
              </div>
            </ProgressRing>
            <div className="text-sm">
              {goalPct >= 1 ? <p className="font-medium text-good">Goal reached — great work!</p> : <p className="text-muted">{settings.dailyGoal - xp} XP to go. One lesson and one game will do it.</p>}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
            {[[Swords, 'Game', XP.game, '/play'], [Trophy, 'Lesson', XP.lesson, next ? `/learn/${next.id}` : '/learn'], [Puzzle, 'Puzzle', XP.puzzle, '/puzzles']].map(([Icon, l, v, to]) => {
              const I = Icon as typeof Swords;
              return (
                <button key={l as string} onClick={() => go(to as string)} className="rounded-xl bg-surface2/70 px-2 py-2.5 transition hover:bg-surface2">
                  <I size={16} className="mx-auto" aria-hidden="true" />
                  <div className="mt-1 font-medium">{l as string}</div>
                  <div className="text-muted">+{v as number} XP</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {auth.enabled && !auth.user && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-surface2/70 px-5 py-3.5 text-sm">
          <Cloud size={18} className="text-brand" aria-hidden="true" />
          <span className="min-w-0 flex-1">You’re a guest — progress lives only in this browser.</span>
          <Button size="sm" variant="dark" onClick={onSignUp}>Create free account</Button>
        </div>
      )}

      {(games.length > 0 || done > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-brand/10 px-5 py-3.5 text-sm">
          <MessageCircle size={18} className="text-brand" aria-hidden="true" />
          <span className="min-w-0 flex-1"><b>Help shape ChessMate.</b> Two minutes of honest feedback helps decide what to fix next, especially if the coach confused you.</span>
          <Button size="sm" variant="dark" onClick={() => go('/feedback')}>Give feedback</Button>
        </div>
      )}

      {/* Secondary: recommendations + recent games + snapshot */}
      <div className="mt-10 grid gap-10 lg:grid-cols-3">
        <section>
          <h2 className="mb-4 font-semibold">Recommended for you</h2>
          <div className="space-y-2">
            {rec && (
              <button onClick={() => go(`/learn/${rec.id}`)} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-surface">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-learn/15 text-learn">{(() => { const I = iconFor(rec.id); return <I size={18} />; })()}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{rec.title}</span><span className="block text-xs text-muted">Based on your last game</span></span>
                <ChevronRight size={16} className="text-muted" />
              </button>
            )}
            {myPuzzles > 0 && (
              <button onClick={() => go('/puzzles')} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-surface">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-bad/10 text-bad"><Puzzle size={18} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{myPuzzles} puzzle{myPuzzles > 1 ? 's' : ''} from your mistakes</span><span className="block text-xs text-muted">Replay the moments that cost you</span></span>
                <ChevronRight size={16} className="text-muted" />
              </button>
            )}
            <button onClick={() => go('/play')} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-surface">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><Swords size={18} /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium">Play a coached game</span><span className="block text-xs text-muted">Every move explained as you play</span></span>
              <ChevronRight size={16} className="text-muted" />
            </button>
          </div>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Recent games</h2>{games.length > 0 && <button onClick={() => go('/analysis')} className="text-sm text-muted hover:text-ink">See all</button>}</div>
          {games.length ? (
            <ul className="divide-y divide-line/70">
              {games.slice(0, 4).map((g) => (
                <li key={g.id}>
                  <button onClick={() => go(`/review/${g.id}`)} className="flex w-full items-center gap-3 py-3 text-left">
                    <span className={cx('h-2 w-2 rounded-full', g.outcome === 'win' ? 'bg-good' : g.outcome === 'loss' ? 'bg-bad' : 'bg-muted')} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium capitalize">{g.outcome} vs {LEVELS[g.level].label}</span>
                      <span className="block text-xs text-muted">{new Date(g.date).toLocaleDateString()} · {g.summary.totalMoves} moves</span>
                    </span>
                    <span className="text-sm tabular-nums">{Math.round(g.summary.accuracy)}%</span>
                    <ScanSearch size={15} className="text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No games yet. Your coach reviews every game you finish.</p>
          )}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Your progress</h2><button onClick={() => go('/progress')} className="text-sm text-muted hover:text-ink">Details</button></div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
            <div><dt className="text-xs text-muted">Level</dt><dd className="text-lg font-semibold">{level.name}</dd></div>
            <div><dt className="text-xs text-muted">Lessons</dt><dd className="text-lg font-semibold tabular-nums">{done}<span className="text-sm text-muted">/{LESSONS.length}</span></dd></div>
            <div><dt className="text-xs text-muted">Est. rating</dt><dd className="text-lg font-semibold tabular-nums">{rating ?? '—'}</dd></div>
            <div><dt className="text-xs text-muted">Avg accuracy</dt><dd className="text-lg font-semibold tabular-nums">{games.length ? `${Math.round(games.reduce((a, g) => a + g.summary.accuracy, 0) / games.length)}%` : '—'}</dd></div>
          </dl>
          {games.length > 1 && <div className="mt-5"><LineChart values={[...games].reverse().slice(-10).map((g) => g.summary.accuracy)} height={70} ariaLabel="Accuracy in your last games" /></div>}
          {!games.length && <ProgressBar className="mt-5" value={done / LESSONS.length} label="Lessons completed" />}
        </section>
      </div>
    </div>
  );
}
