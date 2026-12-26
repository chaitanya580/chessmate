import { useState } from 'react';
import { Check, Cloud, LogOut, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { Button, Segmented, Switch, cx } from '../ui/primitives';
import { useSettings, type Settings } from '../lib/settings';
import type { AuthApi } from '../lib/auth';
import { getScope, removeKey, scopedKey, emitDataChange } from '../lib/scope';

const BOARDS: { id: Settings['board']; name: string; light: string; dark: string }[] = [
  { id: 'sage', name: 'Sage', light: '#eee9da', dark: '#7c9882' },
  { id: 'slate', name: 'Slate', light: '#dee4e8', dark: '#7a8da6' },
  { id: 'walnut', name: 'Walnut', light: '#ecdcc2', dark: '#a87c58' },
  { id: 'ink', name: 'Ink', light: '#d6d8d0', dark: '#565e58' },
];

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line/70 py-8 md:grid-cols-[240px_1fr] md:gap-10">
      <div>
        <h2 className="font-medium">{title}</h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function SettingsPage({ auth, onSignIn }: { auth: AuthApi; onSignIn: () => void }) {
  const [s, set] = useSettings();
  const [cleared, setCleared] = useState(false);

  const clearLocal = () => {
    if (!window.confirm(auth.user ? 'Clear the cached copy on this device? Your account data stays safe in the cloud.' : 'Delete all guest games, lesson stars and puzzles stored in this browser? This cannot be undone.')) return;
    ['chessmate.games.v1', 'chessmate.lessons.v1', 'chessmate.puzzles.v1'].forEach((k) => removeKey(scopedKey(k)));
    emitDataChange();
    setCleared(true);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-8">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      <p className="text-sm text-muted">Preferences are saved on this device.</p>

      <Section title="Appearance" description="Light, dark, or follow your system.">
        <Segmented label="Theme" value={s.theme} onChange={(theme) => set({ theme })} options={[
          { value: 'light', label: <span className="flex items-center gap-1.5"><Sun size={14} />Light</span> },
          { value: 'dark', label: <span className="flex items-center gap-1.5"><Moon size={14} />Dark</span> },
          { value: 'system', label: <span className="flex items-center gap-1.5"><Monitor size={14} />System</span> },
        ]} />
        <Switch checked={s.animations} onChange={(animations) => set({ animations })} label="Animations" description="Smooth piece movement and arrow drawing." />
      </Section>

      <Section title="Board" description="Pick the colours that are easiest on your eyes.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BOARDS.map((b) => (
            <button key={b.id} onClick={() => set({ board: b.id })} aria-pressed={s.board === b.id}
              className={cx('rounded-xl p-2 text-left transition', s.board === b.id ? 'bg-surface shadow-soft ring-2 ring-brand' : 'hover:bg-surface2/70')}>
              <div className="grid aspect-square grid-cols-4 overflow-hidden rounded-lg">
                {Array.from({ length: 16 }, (_, i) => <div key={i} style={{ background: (Math.floor(i / 4) + i) % 2 ? b.dark : b.light }} />)}
              </div>
              <div className="mt-2 flex items-center justify-between text-sm font-medium">{b.name}{s.board === b.id && <Check size={14} className="text-brand" />}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Coach" description="How much the coach shows after each move.">
        <Segmented label="Explanation depth" value={s.coachDetail} onChange={(coachDetail) => set({ coachDetail })} options={[
          { value: 'quick', label: 'Quick insights' }, { value: 'detailed', label: 'Always detailed' },
        ]} />
        <Switch checked={s.safetyNet} onChange={(safetyNet) => set({ safetyNet })} label="Safety net" description="Red dots on squares where your piece wouldn’t be safe, and a “Careful!” check before you leave a piece unprotected." />
        <Switch checked={s.pauseAfterMove} onChange={(pauseAfterMove) => set({ pauseAfterMove })} label="Pause after my move" description="The computer waits until you press Continue, so you have time to read the coach." />
        <Switch checked={s.coachArrows} onChange={(coachArrows) => set({ coachArrows })} label="Visual explanations" description="Draw attack, defence and threat arrows on the board by default." />
        <Switch checked={s.aiWording} onChange={(aiWording) => set({ aiWording })} label="AI wording" description="When available, let an AI model rephrase the verified explanations in friendlier language." />
      </Section>

      <Section title="Daily goal" description="XP comes from games (15), wins (+5), lessons (20) and puzzles (5).">
        <Segmented label="Daily goal" value={String(s.dailyGoal) as '20' | '40' | '60'} onChange={(v) => set({ dailyGoal: Number(v) as Settings['dailyGoal'] })} options={[
          { value: '20', label: 'Casual · 20 XP' }, { value: '40', label: 'Regular · 40 XP' }, { value: '60', label: 'Serious · 60 XP' },
        ]} />
      </Section>

      <Section title="Account" description={auth.user ? 'Your progress syncs to the cloud.' : 'Sign in to keep your progress safe across devices.'}>
        {auth.user ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface p-4 shadow-soft">
            <div className="flex items-center gap-3">
              <Cloud size={18} className="text-brand" aria-hidden="true" />
              <div>
                <div className="text-sm font-medium">{auth.displayName}</div>
                <div className="text-xs text-muted">{auth.user.email} · {auth.sync.status === 'synced' ? 'synced' : auth.sync.status}</div>
              </div>
            </div>
            <Button size="sm" icon={LogOut} onClick={() => void auth.signOut()}>Sign out</Button>
          </div>
        ) : auth.enabled ? (
          <Button variant="primary" onClick={onSignIn}>Sign in or create an account</Button>
        ) : (
          <p className="text-sm text-muted">Accounts are not configured for this build.</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="danger" size="sm" icon={Trash2} onClick={clearLocal}>{getScope() === 'guest' ? 'Delete guest data' : 'Clear device cache'}</Button>
          {cleared && <span className="text-sm text-muted">Done.</span>}
        </div>
      </Section>
    </div>
  );
}
