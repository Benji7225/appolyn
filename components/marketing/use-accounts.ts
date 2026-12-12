'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getCache, setCache } from '@/lib/cache';
import type { AccountView } from './accounts';

export type AccountsPayload = {
  accounts: AccountView[];
  schema: { multi: boolean; stats: boolean };
  lastStatsAt: string | null;
};

export async function authHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

// Comptes sociaux + état calculé côté serveur. Dernier résultat gardé en mémoire pour
// que le changement d'onglet soit instantané (même principe que lib/cache).
export function useSocialAccounts() {
  const cached = getCache<AccountsPayload>('social:accounts');
  const [data, setData] = useState<AccountsPayload | null>(cached ?? null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const r = await fetch('/api/social/accounts', { headers: await authHeaders(), cache: 'no-store' });
      const j = await r.json() as AccountsPayload & { error?: string };
      if (!r.ok || j.error) throw new Error(j.error ?? `HTTP ${r.status}`);
      setData(j);
      setCache('social:accounts', j);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lecture des comptes impossible.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { data, loading, error, reload, setData };
}
