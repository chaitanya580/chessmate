import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import type { AuthApi } from '../lib/auth';

type Mode = 'signin' | 'signup' | 'forgot' | 'new-password';

export function AuthDialog({ initial = 'signin', onClose }: { initial?: Mode; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError('');
    setInfo('');
    const redirect = window.location.origin + window.location.pathname;
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onClose();
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email, password, options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: redirect },
        });
        if (error) throw error;
        if (data.session) onClose();
        else setInfo('Almost done! We sent a confirmation link to your email. Open it, then come back and sign in.');
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirect });
        if (error) throw error;
        setInfo('If that email has an account, a reset link is on its way.');
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setInfo('Password updated — you’re signed in.');
        setTimeout(onClose, 1200);
      }
    } catch (err) {
      // supabase-js reports an unreachable server as a retryable fetch error
      const offline = err instanceof Error && (err.name === 'AuthRetryableFetchError' || /fetch/i.test(err.message));
      setError(offline ? 'Accounts are temporarily unavailable. You can keep playing as a guest; your progress stays saved in this browser.'
        : err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const title = { signin: 'Welcome back', signup: 'Create your free account', forgot: 'Reset your password', 'new-password': 'Choose a new password' }[mode];
  const input = 'w-full rounded-xl border border-line bg-surface2/60 px-3 py-2.5 text-sm outline-none focus:border-brand';

  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form onSubmit={submit} className="card w-full max-w-sm p-6" initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 text-3xl">♞</div>
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm text-muted">
          {mode === 'signup' ? 'Save your games, lesson stars and progress across devices.' : mode === 'signin' ? 'Sign in to sync your progress.' : ''}
        </p>

        <div className="mt-5 space-y-3">
          {mode === 'signup' && (
            <input className={input} placeholder="Display name (optional)" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
          )}
          {mode !== 'new-password' && (
            <input className={input} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          )}
          {mode !== 'forgot' && (
            <input className={input} type="password" required minLength={6} placeholder={mode === 'signin' ? 'Password' : 'Password (6+ characters)'} value={password}
              onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
          )}
        </div>

        {error && <p className="mt-3 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-400">{error}</p>}
        {info && <p className="mt-3 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">{info}</p>}

        <button className="btn-primary mt-5 w-full py-2.5" disabled={busy}>
          {busy ? 'Please wait…' : { signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link', 'new-password': 'Save password' }[mode]}
        </button>

        <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
          {mode === 'signin' && <>
            <button type="button" className="text-brand hover:underline" onClick={() => setMode('signup')}>Create an account</button>
            <button type="button" className="text-muted hover:text-ink" onClick={() => setMode('forgot')}>Forgot password?</button>
          </>}
          {(mode === 'signup' || mode === 'forgot') && (
            <button type="button" className="text-brand hover:underline" onClick={() => setMode('signin')}>Already have an account? Sign in</button>
          )}
        </div>
        {mode === 'signup' && <p className="mt-4 text-xs text-muted">By creating an account you agree to the <a className="underline" href="#/terms" onClick={onClose}>terms</a> and <a className="underline" href="#/privacy" onClick={onClose}>privacy policy</a>.</p>}
        {mode === 'signup' && <p className="mt-4 text-xs text-muted">Anything you’ve played as a guest in this browser will be moved into your new account.</p>}
      </motion.form>
    </motion.div>
  );
}

const SYNC_LABEL = { guest: '', syncing: 'Syncing…', synced: 'Synced', error: 'Sync failed' } as const;

export function AccountMenu({ auth, onSignIn }: { auth: AuthApi; onSignIn: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!auth.enabled || !auth.ready) return null;
  if (!auth.user) return <button className="btn-ghost h-9" onClick={onSignIn}>Sign in</button>;

  const s = auth.sync.status;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-2 hover:bg-surface2">
        <span className="grid h-6 w-6 place-items-center rounded-lg bg-brand text-xs font-bold uppercase text-white">{auth.displayName.charAt(0) || '?'}</span>
        <span className="hidden max-w-[8rem] truncate text-sm font-medium sm:inline">{auth.displayName}</span>
        <span className={`h-2 w-2 rounded-full ${s === 'synced' ? 'bg-emerald-500' : s === 'error' ? 'bg-rose-500' : 'animate-pulse bg-amber-400'}`} title={SYNC_LABEL[s]} />
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-40 w-64 p-3 shadow-xl">
          <div className="truncate text-sm font-semibold">{auth.displayName}</div>
          <div className="truncate text-xs text-muted">{auth.user.email}</div>
          <div className={`mt-2 text-xs ${s === 'error' ? 'text-rose-400' : 'text-muted'}`}>
            {s === 'synced' ? '✓ Progress synced to your account' : s === 'error' ? `Sync failed: ${auth.sync.lastError}` : 'Syncing your progress…'}
          </div>
          <button className="btn-ghost mt-3 w-full" onClick={() => { setOpen(false); void auth.signOut(); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}

export function GuestBanner({ auth, onSignUp }: { auth: AuthApi; onSignUp: () => void }) {
  if (!auth.enabled || !auth.ready || auth.user) return null;
  return (
    <div className="card mb-6 flex flex-wrap items-center gap-3 border-brand/30 bg-brand/[0.06] p-4">
      <span className="text-2xl">☁</span>
      <p className="min-w-0 flex-1 text-sm">You’re playing as a <b>guest</b> — your progress is saved only in this browser. Create a free account to keep it safe and use it on any device.</p>
      <button className="btn-primary" onClick={onSignUp}>Create account</button>
    </div>
  );
}
