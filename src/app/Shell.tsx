import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, ChevronsLeft, ChevronsRight, GraduationCap, Home, LogIn, MessageCircle, Puzzle, ScanSearch, Settings, Star, Swords, type LucideIcon,
} from 'lucide-react';
import { Logo, LogoMark, ProgressBar, ProgressRing, cx } from '../ui/primitives';
import type { AuthApi } from '../lib/auth';
import { LESSONS } from '../learn/lessons';
import { loadProgress } from '../learn/progress';
import { learningLevel, today, xpByDay } from '../lib/activity';
import { useSettings } from '../lib/settings';
import { readJSON, writeJSON } from '../lib/scope';
import { REPO_URL } from '../lib/links';

export const NAV: { path: string; label: string; icon: LucideIcon; mobile?: boolean }[] = [
  { path: '/home', label: 'Home', icon: Home, mobile: true },
  { path: '/play', label: 'Play chess', icon: Swords, mobile: true },
  { path: '/learn', label: 'Learn', icon: GraduationCap, mobile: true },
  { path: '/puzzles', label: 'Puzzles', icon: Puzzle, mobile: true },
  { path: '/analysis', label: 'Game analysis', icon: ScanSearch },
  { path: '/progress', label: 'My progress', icon: BarChart3, mobile: true },
  { path: '/feedback', label: 'Feedback', icon: MessageCircle },
  { path: '/settings', label: 'Settings', icon: Settings },
];

const isActive = (path: string, current: string) =>
  current === path || current.startsWith(path + '/') || (path === '/analysis' && current.startsWith('/review/'));

function ProfileBlock({ auth, collapsed, onSignIn, go }: { auth: AuthApi; collapsed: boolean; onSignIn: () => void; go: (p: string) => void }) {
  const [settings] = useSettings();
  const done = Object.keys(loadProgress()).length;
  const xp = xpByDay()[today()] ?? 0;
  const level = learningLevel();
  const name = auth.user ? auth.displayName : 'Guest';
  const sync = auth.sync.status;

  if (collapsed) {
    return (
      <button onClick={() => go('/progress')} className="mx-auto mb-2" aria-label={`Daily goal ${xp} of ${settings.dailyGoal} XP`} title={`Daily goal: ${xp}/${settings.dailyGoal} XP`}>
        <ProgressRing value={xp / settings.dailyGoal} size={40} stroke={4}>
          <span className="text-[10px] font-semibold tabular-nums">{xp}</span>
        </ProgressRing>
      </button>
    );
  }
  return (
    <div className="rounded-2xl bg-surface2/70 p-3">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-sm font-semibold uppercase text-bg">{name.charAt(0)}</div>
          {auth.user && <span className={cx('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-surface2', sync === 'synced' ? 'bg-good' : sync === 'error' ? 'bg-bad' : 'bg-learn')} title={sync === 'synced' ? 'Synced' : sync === 'error' ? 'Sync failed' : 'Syncing'} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="text-xs text-muted">{level.name} · {done}/{LESSONS.length} lessons</div>
        </div>
        <ProgressRing value={xp / settings.dailyGoal} size={34} stroke={3.5} label={`Daily goal ${xp} of ${settings.dailyGoal} XP`}>
          <span className="text-[9px] font-semibold tabular-nums">{Math.min(99, xp)}</span>
        </ProgressRing>
      </div>
      <ProgressBar value={level.next.done / level.next.total} className="mt-3" label={`${level.name} track progress`} />
      <div className="mt-1.5 flex justify-between text-xs text-muted">
        <span>{level.name} track</span>
        <span className="tabular-nums">{level.next.done}/{level.next.total}</span>
      </div>
      {auth.enabled && !auth.user && (
        <button onClick={onSignIn} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-surface py-1.5 text-xs font-medium shadow-soft hover:bg-bg">
          <LogIn size={13} aria-hidden="true" /> Sign in to sync progress
        </button>
      )}
    </div>
  );
}

export function Shell({ path, go, auth, onSignIn, children }: { path: string; go: (p: string) => void; auth: AuthApi; onSignIn: () => void; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => readJSON('chessmate.sidebar.collapsed', false));
  useEffect(() => writeJSON('chessmate.sidebar.collapsed', collapsed), [collapsed]);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar: icon rail on tablet, full (collapsible) on desktop */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 248 }}
        transition={{ type: 'spring', stiffness: 400, damping: 40 }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line/70 bg-bg px-3 py-4 md:flex max-xl:!w-[76px]"
      >
        <button onClick={() => go('/')} className="mb-6 flex items-center px-2" aria-label="ChessMate home">
          <span className={cx('xl:hidden', collapsed && 'xl:block')}><LogoMark /></span>
          <span className={cx('hidden', !collapsed && 'xl:block')}><Logo /></span>
        </button>
        <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
          {NAV.map((n) => {
            const active = isActive(n.path, path);
            return (
              <button
                key={n.path}
                onClick={() => go(n.path)}
                aria-current={active ? 'page' : undefined}
                title={n.label}
                className={cx('relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors', active ? 'text-ink' : 'text-muted hover:bg-surface2/60 hover:text-ink')}
              >
                {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <n.icon size={18} strokeWidth={active ? 2.2 : 1.8} className="relative shrink-0" aria-hidden="true" />
                <span className={cx('relative hidden whitespace-nowrap', !collapsed && 'xl:inline')}>{n.label}</span>
                {active && <span className="absolute -left-3 top-1/2 h-4 w-1 -translate-y-1/2 rounded-r-full bg-lime" />}
              </button>
            );
          })}
        </nav>
        <div className={cx('hidden', !collapsed && 'xl:block')}><ProfileBlock auth={auth} collapsed={false} onSignIn={onSignIn} go={go} /></div>
        <div className={cx('xl:hidden', collapsed && 'xl:block')}><ProfileBlock auth={auth} collapsed onSignIn={onSignIn} go={go} /></div>
        <a
          href={REPO_URL} target="_blank" rel="noreferrer" title="Star on GitHub" aria-label="Star ChessMate on GitHub"
          className="mt-2 flex h-8 items-center justify-center gap-2 rounded-lg text-xs text-muted hover:bg-surface2/60 hover:text-ink"
        >
          <Star size={15} aria-hidden="true" /> <span className={cx('hidden', !collapsed && 'xl:inline')}>Star on GitHub</span>
        </a>
        <button
          onClick={() => setCollapsed((c: boolean) => !c)}
          className="mt-2 hidden h-8 items-center justify-center gap-2 rounded-lg text-xs text-muted hover:bg-surface2/60 hover:text-ink xl:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight size={15} /> : <><ChevronsLeft size={15} /> Collapse</>}
        </button>
      </motion.aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line/70 bg-bg/85 px-4 backdrop-blur-xl md:hidden">
          <button onClick={() => go('/home')} aria-label="Home"><Logo /></button>
          <div className="flex items-center gap-1">
            <button onClick={() => go('/analysis')} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-surface2" aria-label="Game analysis"><ScanSearch size={18} /></button>
            <button onClick={() => go('/settings')} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-surface2" aria-label="Settings"><Settings size={18} /></button>
          </div>
        </header>
        <main className="min-w-0 flex-1 pb-24 md:pb-0">{children}</main>
      </div>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(64px+env(safe-area-inset-bottom))] items-start border-t border-line/70 bg-bg/90 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-xl md:hidden" aria-label="Main">
        {NAV.filter((n) => n.mobile).map((n) => {
          const active = isActive(n.path, path);
          return (
            <button key={n.path} onClick={() => go(n.path)} aria-current={active ? 'page' : undefined}
              className={cx('flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium', active ? 'text-ink' : 'text-muted')}>
              <span className={cx('grid h-7 w-12 place-items-center rounded-full transition-colors', active && 'bg-lime/70 text-[rgb(28,30,27)]')}>
                <n.icon size={18} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
              </span>
              {n.label.replace('Play chess', 'Play').replace('My progress', 'Progress')}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
