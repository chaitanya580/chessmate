import { useState } from 'react';
import { ChevronRight, ScanSearch } from 'lucide-react';
import { loadGames } from '../game/storage';
import { LEVELS } from '../coach/bot';
import { Badge, Button, EmptyState, Segmented } from '../ui/primitives';

export function AnalysisPage({ go }: { go: (p: string) => void }) {
  const [filter, setFilter] = useState<'all' | 'win' | 'loss' | 'draw'>('all');
  const games = loadGames();
  const shown = games.filter((g) => filter === 'all' || g.outcome === filter);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-3xl">Game analysis</h1>
          <p className="mt-1 text-muted">Every finished game gets a move-by-move review from your coach.</p>
        </div>
        {games.length > 0 && <Segmented label="Filter games" size="sm" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'win', label: 'Wins' }, { value: 'loss', label: 'Losses' }, { value: 'draw', label: 'Draws' }]} />}
      </div>

      {!games.length ? (
        <EmptyState icon={ScanSearch} title="No games to review yet" body="Play a game against the computer. When it ends, the full analysis appears here — accuracy, turning points and missed tactics." action={<Button variant="primary" onClick={() => go('/play')}>Play a game</Button>} />
      ) : (
        <ul className="mt-8 divide-y divide-line/70">
          {shown.map((g) => {
            const c = g.summary.counts;
            return (
              <li key={g.id}>
                <button onClick={() => go(`/review/${g.id}`)} className="group flex w-full items-center gap-4 rounded-xl px-2 py-4 text-left transition hover:bg-surface">
                  <Badge tone={g.outcome === 'win' ? 'good' : g.outcome === 'loss' ? 'bad' : 'neutral'} className="w-14 justify-center capitalize">{g.outcome}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">vs Computer · {LEVELS[g.level].label} <span className="text-muted">as {g.userColor === 'w' ? 'White' : 'Black'}</span></div>
                    <div className="truncate text-xs text-muted">{new Date(g.date).toLocaleString()} · {g.summary.totalMoves} moves · {g.resultText}</div>
                  </div>
                  <div className="hidden text-right text-xs text-muted sm:block">
                    <span className="text-good">{c.best + c.excellent} great</span> · <span className="text-learn">{c.inaccuracy} could be better</span> · <span className="text-bad">{c.mistake + c.blunder} errors</span>
                  </div>
                  <div className="w-12 text-right text-sm font-semibold tabular-nums">{Math.round(g.summary.accuracy)}%</div>
                  <ChevronRight size={16} className="text-muted transition group-hover:translate-x-0.5" />
                </button>
              </li>
            );
          })}
          {!shown.length && <li className="py-8 text-center text-sm text-muted">No games match this filter.</li>}
        </ul>
      )}
    </div>
  );
}
