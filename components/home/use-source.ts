'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Une source de chiffres de l'Accueil : chaque carte charge SEULE, et affiche tout de
// suite le dernier chiffre connu avec « Mis à jour il y a … » (copié de Stripe Home
// « Updated 3:28 PM » et de RevenueCat, qui gardent la dernière valeur à l'écran pendant
// le recalcul). Le dernier résultat est gardé dans le navigateur (localStorage) : rouvrir
// l'Accueil ne repart jamais d'un écran vide.

type Stored<T> = { v: T; at: number };
const PREFIX = 'appolyn:home:';

function read<T>(key: string): Stored<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Stored<T>) : null;
  } catch { return null; }
}
function write<T>(key: string, v: T) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ v, at: Date.now() })); } catch { /* quota : tant pis */ }
}

export type Source<T> = {
  data: T | null;
  savedAt: number | null;
  loading: boolean; // aucun chiffre à montrer encore
  refreshing: boolean; // un chiffre est affiché, la mise à jour tourne
  slow: boolean; // > slowMs sans aucun chiffre : la carte dit pourquoi elle attend
  error: string | null;
  reload: () => void;
};

export function useSource<T>(key: string | null, fetcher: () => Promise<T>, slowMs = 2000): Source<T> {
  const [state, setState] = useState<{ data: T | null; savedAt: number | null; running: boolean; error: string | null }>(
    { data: null, savedAt: null, running: false, error: null },
  );
  const [slow, setSlow] = useState(false);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const run = useRef(0);

  const load = useCallback(async () => {
    if (!key) return;
    const id = ++run.current;
    setState((s) => ({ ...s, running: true, error: null }));
    try {
      const v = await fetcherRef.current();
      if (id !== run.current) return;
      write(key, v);
      setState({ data: v, savedAt: Date.now(), running: false, error: null });
    } catch (e) {
      if (id !== run.current) return;
      setState((s) => ({ ...s, running: false, error: e instanceof Error ? e.message : 'Lecture impossible.' }));
    }
  }, [key]);

  useEffect(() => {
    if (!key) { setState({ data: null, savedAt: null, running: false, error: null }); return; }
    const hit = read<T>(key);
    setState({ data: hit?.v ?? null, savedAt: hit?.at ?? null, running: true, error: null });
    setSlow(false);
    const t = setTimeout(() => setSlow(true), slowMs);
    load();
    return () => clearTimeout(t);
  }, [key, load, slowMs]);

  return {
    data: state.data,
    savedAt: state.savedAt,
    loading: state.data == null && state.running,
    refreshing: state.data != null && state.running,
    slow: slow && state.data == null && state.running,
    error: state.error,
    reload: load,
  };
}

// Préférences de l'Accueil (période, cartes choisies, guide masqué).
export function usePref<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    try { const raw = localStorage.getItem(PREFIX + 'pref:' + key); if (raw != null) setV(JSON.parse(raw) as T); } catch { /* défaut */ }
  }, [key]);
  const set = useCallback((next: T) => {
    setV(next);
    try { localStorage.setItem(PREFIX + 'pref:' + key, JSON.stringify(next)); } catch { /* ignore */ }
  }, [key]);
  return [v, set];
}
