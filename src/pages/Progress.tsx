import { BarChart3, Flame, Swords, Target, TrendingUp } from 'lucide-react';
import { ActivityGrid, BarList, Donut, LineChart } from '../ui/charts';
import { Button, EmptyState, ProgressBar } from '../ui/primitives';
import { loadGames } from '../game/storage';
import { LESSONS, LESSON_FOR_TAG, TRACKS, lessonById, type Track } from '../learn/lessons';
import { loadProgress } from '../learn/progress';
import { loadPuzzleLog } from '../learn/puzzles';
import { learningLevel, ratingEstimate, streak, xpByDay } from '../lib/activity';
import { LEVELS, type Level } from '../coach/bot';
import type { AuthApi } from '../lib/auth';

const MISTAKES: Record<string, string> = {
  'hung-piece': 'Leaving pieces undefended',
  'ignored-threat': 'Missing opponent threats',
  'early-queen': 'Bringing the queen out early',
  'king-walk': 'Moving the king too early',
  repeat: 'Moving the same piece twice',
  'king-shield': 'Weakening your king’s pawns',
};
const STRENGTHS: Record<string, string> = {
  develop: 'Developing pieces', castle: 'Castling on time', center: 'Controlling the centre', fork: 'Forks', pin: 'Pins',
  skewer: 'Skewers', 'discovered-attack': 'Discovered attacks', capture: 'Winning material',
};

export function ProgressPage({ go, auth, onSignUp }: { go: (p: string) => void; auth: AuthApi; onSignUp: () => void }) {
  const games = loadGames();
  const chrono = [...games].reverse();
  const progress = loadProgress();
  const puzzles = Object.values(loadPuzzleLog());
  const days = xpByDay();
  const s = streak(days);
  const rating = ratingEstimate();
  const level = learningLevel();
  const wins = games.filter((g) => g.outcome === 'win').length;
  const losses = games.filter((g) => g.outcome === 'loss').length;
  const draws = games.length - wins - losses;
  const acc = games.length ? games.reduce((a, g) => a + g.summary.accuracy, 0) / games.length : 0;
  const recentAcc = chrono.slice(-5).reduce((a, g) => a + g.summary.accuracy, 0) / Math.max(1, Math.min(5, chrono.length));
  const firstAcc = chrono.slice(0, 5).reduce((a, g) => a + g.summary.accuracy, 0) / Math.max(1, Math.min(5, chrono.length));
  const puzzleFirstTry = puzzles.length ? Math.round((puzzles.filter((p) => p.firstTry).length / puzzles.length) * 100) : null;

  const tags: Record<string, number> = {};
  for (const g of games) for (const p of g.plies) if (p.report?.side === 'you') for (const t of p.report.tags) tags[t] = (tags[t] ?? 0) + 1;
  const mistakes = Object.entries(MISTAKES).map(([k, label]) => ({ k, label, value: tags[k] ?? 0 })).filter((m) => m.value).sort((a, b) => b.value - a.value);
  const strengths = Object.entries(STRENGTHS).map(([k, label]) => ({ label, value: tags[k] ?? 0 })).filter((m) => m.value).sort((a, b) => b.value - a.value).slice(0, 5);

  const byLevel = (Object.keys(LEVELS) as Level[]).map((l) => {
    const gs = games.filter((g) => g.level === l);
    return { l, n: gs.length, w: gs.filter((g) => g.outcome === 'win').length };
  }).filter((x) => x.n);

  const blunders = games.reduce((a, g) => a + g.summary.counts.blunder, 0);
  const movesPlayed = games.reduce((a, g) => a + g.plies.filter((p) => p.report?.side === 'you').length, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-3xl">My progress</h1>
          <p className="mt-1 text-muted">{auth.user ? 'Synced to your account.' : 'Stored in this browser.'} Current level: <span className="font-medium text-ink">{level.name}</span></p>
        </div>
        {!auth.user && auth.enabled && <Button size="sm" onClick={onSignUp}>Save progress to an account</Button>}
      </div>

      {/* Headline numbers */}
      <dl className="mt-8 grid grid-cols-2 gap-y-6 border-y border-line/70 py-6 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Games played', games.length, Swords],
          ['Win rate', games.length ? `${Math.round((wins / games.length) * 100)}%` : '—', TrendingUp],
          ['Streak', `${s} day${s === 1 ? '' : 's'}`, Flame],
          ['Est. rating', rating ?? '—', BarChart3],
          ['Move accuracy', games.length ? `${Math.round(acc)}%` : '—', Target],
          ['Puzzles first try', puzzleFirstTry !== null ? `${puzzleFirstTry}%` : '—', Target],
        ].map(([l, v, Icon]) => {
          const I = Icon as typeof Swords;
          return (
            <div key={l as string} className="px-1">
              <dt className="flex items-center gap-1.5 text-xs text-muted"><I size={13} aria-hidden="true" />{l as string}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{v as string}</dd>
            </div>
          );
        })}
      </dl>
      {rating && <p className="mt-2 text-xs text-muted">Rating is an estimate from your results against the computer levels — not an official rating.</p>}

      {!games.length && !Object.keys(progress).length ? (
        <EmptyState icon={BarChart3} title="Your progress will appear here" body="Finish a lesson or a game and ChessMate starts tracking your accuracy, strengths and the mistakes worth fixing." action={<Button variant="primary" onClick={() => go('/learn')}>Start a lesson</Button>} />
      ) : (
        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="space-y-12">
            <section>
              <div className="mb-1 flex items-baseline justify-between gap-4">
                <h2 className="font-semibold">Accuracy over time</h2>
                {chrono.length >= 4 && <span className={`text-sm ${recentAcc >= firstAcc ? 'text-good' : 'text-bad'}`}>{recentAcc >= firstAcc ? '▲' : '▼'} {Math.abs(Math.round(recentAcc - firstAcc))} pts vs your first games</span>}
              </div>
              <p className="mb-4 text-sm text-muted">How close your moves are to the engine’s best, game by game.</p>
              <LineChart values={chrono.slice(-20).map((g) => g.summary.accuracy)} labels={['Older', 'Latest']} ariaLabel="Accuracy over your last games" />
            </section>

            <section>
              <h2 className="font-semibold">Areas to improve</h2>
              <p className="mb-4 text-sm text-muted">Habits the coach flagged in your games. Each links to the lesson that fixes it.</p>
              <BarList tone="bad" empty="No recurring mistakes yet — nice!" items={mistakes.map((m) => ({ label: m.label, value: m.value, actionLabel: 'Practise', action: LESSON_FOR_TAG[m.k] ? () => go(`/learn/${LESSON_FOR_TAG[m.k]}`) : undefined }))} />
              {mistakes[0] && LESSON_FOR_TAG[mistakes[0].k] && (
                <div className="mt-5 rounded-2xl bg-learn/10 p-4 text-sm">
                  <span className="font-medium">Focus next:</span> {mistakes[0].label.toLowerCase()} happens most often. The <button onClick={() => go(`/learn/${LESSON_FOR_TAG[mistakes[0].k]}`)} className="font-medium text-brand underline-offset-2 hover:underline">{lessonById(LESSON_FOR_TAG[mistakes[0].k])?.title}</button> lesson targets exactly this.
                </div>
              )}
            </section>

            <section>
              <h2 className="font-semibold">Strengths</h2>
              <p className="mb-4 text-sm text-muted">Good ideas you’ve already used in real games.</p>
              <BarList tone="good" empty="Play a few games to discover your strengths." items={strengths} />
            </section>
          </div>

          <div className="space-y-12">
            <section>
              <h2 className="mb-4 font-semibold">Results</h2>
              <div className="flex items-center gap-6">
                <Donut ariaLabel={`${wins} wins, ${draws} draws, ${losses} losses`} parts={[
                  { value: wins, color: 'rgb(var(--good))', label: 'Wins' }, { value: draws, color: 'rgb(var(--muted))', label: 'Draws' }, { value: losses, color: 'rgb(var(--bad))', label: 'Losses' },
                ]} center={<div><div className="text-xl font-semibold">{games.length}</div><div className="text-[10px] text-muted">games</div></div>} />
                <ul className="space-y-1.5 text-sm">
                  <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-good" />{wins} wins</li>
                  <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-muted" />{draws} draws</li>
                  <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-bad" />{losses} losses</li>
                </ul>
              </div>
              {byLevel.length > 0 && (
                <table className="mt-5 w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted"><th className="pb-2 font-normal">Opponent</th><th className="pb-2 font-normal">Games</th><th className="pb-2 text-right font-normal">Won</th></tr></thead>
                  <tbody>{byLevel.map((x) => <tr key={x.l} className="border-t border-line/70"><td className="py-2">{LEVELS[x.l].label}</td><td className="py-2 tabular-nums">{x.n}</td><td className="py-2 text-right tabular-nums">{Math.round((x.w / x.n) * 100)}%</td></tr>)}</tbody>
                </table>
              )}
              {movesPlayed > 0 && <p className="mt-4 text-sm text-muted">{blunders} blunder{blunders === 1 ? '' : 's'} in {movesPlayed} moves — that’s one every {blunders ? Math.round(movesPlayed / blunders) : '∞'} moves.</p>}
            </section>

            <section>
              <h2 className="font-semibold">Consistency</h2>
              <p className="mb-4 text-sm text-muted">XP earned each day over the last seven weeks.</p>
              <ActivityGrid days={days} />
            </section>

            <section>
              <h2 className="mb-4 font-semibold">Learning path</h2>
              <div className="space-y-4">
                {(Object.keys(TRACKS) as Track[]).map((t) => {
                  const ls = LESSONS.filter((l) => l.track === t);
                  const n = ls.filter((l) => progress[l.id]).length;
                  return (
                    <div key={t}>
                      <div className="mb-1.5 flex justify-between text-sm"><span>{TRACKS[t].title}</span><span className="tabular-nums text-muted">{n}/{ls.length}</span></div>
                      <ProgressBar value={n / ls.length} label={`${TRACKS[t].title} lessons`} />
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
