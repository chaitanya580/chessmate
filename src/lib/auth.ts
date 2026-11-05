import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { getSyncStatus, onSyncStatus, signedOut, syncAccount } from './sync';

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [recovery, setRecovery] = useState(false);
  const [sync, setSync] = useState(getSyncStatus());

  useEffect(() => onSyncStatus(() => setSync(getSyncStatus())), []);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      setReady(true);
      // Defer Supabase calls out of the auth callback (avoids a supabase-js lock deadlock).
      if ((event === 'INITIAL_SESSION' || event === 'SIGNED_IN') && s) setTimeout(() => void syncAccount(s.user), 0);
      if (event === 'SIGNED_OUT') signedOut();
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const user = session?.user ?? null;
  const displayName = (user?.user_metadata?.display_name as string | undefined) || user?.email?.split('@')[0] || '';

  return {
    enabled: !!supabase,
    ready,
    user,
    displayName,
    sync,
    recovery,
    endRecovery: () => setRecovery(false),
    signOut: () => supabase?.auth.signOut(),
  };
}

export type AuthApi = ReturnType<typeof useAuth>;
