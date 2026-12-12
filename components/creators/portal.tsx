'use client';

// Briques du portail des créateurs (pages publiques /createurs/…). Accès copié de Dub Partners
// (le partenaire a son propre compte, créé depuis la page du programme, puis retrouve ses
// programmes dans son espace) avec la connexion d'Appolyn : e-mail et mot de passe, ou Google.
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GoogleButton } from '@/components/auth/google-button';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export function useSessionUser(): { user: User | null; ready: boolean } {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let off = false;
    void supabase.auth.getSession().then(({ data }) => { if (!off) { setUser(data.session?.user ?? null); setReady(true); } });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => { setUser(s?.user ?? null); setReady(true); });
    return () => { off = true; subscription.unsubscribe(); };
  }, []);
  return { user, ready };
}

export function PortalShell({ children, user }: { children: React.ReactNode; user: User | null }) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="h-14 border-b border-border/50 px-4 md:px-8 flex items-center gap-3">
        <Link href="/createurs" className="flex items-center gap-2.5 min-w-0">
          <Image src="/logo_3MN_(1).png" alt="Appolyn" width={26} height={26} className="rounded-md shrink-0" />
          <span className="font-semibold text-sm">Appolyn</span>
          <span className="text-sm text-muted-foreground truncate">· Espace créateurs</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 min-w-0">
          {user ? (
            <>
              <span className="hidden sm:block text-[12px] text-muted-foreground truncate max-w-[220px]">{user.email}</span>
              <Button size="sm" variant="ghost" onClick={() => void supabase.auth.signOut({ scope: 'local' })} title="Se déconnecter">
                <LogOut className="h-3.5 w-3.5 sm:mr-1.5" /><span className="hidden sm:inline">Se déconnecter</span>
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" asChild><Link href="/createurs">Mon espace</Link></Button>
          )}
        </div>
      </header>
      <main className="flex-1 w-full px-4 md:px-8 py-6 md:py-8">{children}</main>
      <footer className="px-4 md:px-8 py-5 border-t border-border/50 text-[11px] text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
        <span>Espace créateurs propulsé par Appolyn</span>
        <Link href="/legal" className="hover:text-foreground">Mentions et conditions</Link>
      </footer>
    </div>
  );
}

function frenchAuthError(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou mot de passe incorrect.';
  if (/already registered|already exists/i.test(msg)) return 'Un compte existe déjà avec cet e-mail : connecte-toi.';
  if (/at least 6 characters|password should be/i.test(msg)) return 'Le mot de passe doit faire au moins 6 caractères.';
  if (/email not confirmed/i.test(msg)) return 'Confirme d\'abord ton e-mail avec le lien reçu.';
  if (/invalid email|unable to validate email/i.test(msg)) return 'Cette adresse e-mail n\'est pas valide.';
  if (/rate limit|too many/i.test(msg)) return 'Trop d\'essais d\'affilée : réessaie dans quelques minutes.';
  return msg;
}

// Inscription ou connexion sur place, sans quitter la page de la campagne (Dub : « Apply » ouvre
// la création du compte partenaire, puis la candidature).
export function AuthPanel({ returnPath, title, subtitle }: { returnPath: string; title: string; subtitle?: string }) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setInfo('');
    if (mode === 'signup') {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(), password, options: { emailRedirectTo: `${window.location.origin}${returnPath}` },
      });
      if (err) setError(frenchAuthError(err.message));
      else if (!data.session) setInfo('Compte créé. Ouvre le lien reçu par e-mail pour le confirmer, puis reviens ici.');
    } else {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) setError(frenchAuthError(err.message));
    }
    setBusy(false);
  };
  const google = async () => {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}${returnPath}` } });
    if (err) setError(frenchAuthError(err.message));
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[15px] font-semibold">{title}</p>
        {subtitle && <p className="text-[13px] text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-[13px]">
        {(['signup', 'login'] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setError(''); setInfo(''); }}
            className={cn('h-8 rounded-md transition-colors', mode === m ? 'bg-background shadow-sm font-medium' : 'text-muted-foreground hover:text-foreground')}>
            {m === 'signup' ? 'Créer mon compte' : 'J\'ai un compte'}
          </button>
        ))}
      </div>
      <GoogleButton onClick={() => void google()} label="Continuer avec Google" />
      <div className="flex items-center gap-3">
        <div className="h-px bg-border flex-1" /><span className="text-xs text-muted-foreground">ou</span><div className="h-px bg-border flex-1" />
      </div>
      <form onSubmit={submit} className="space-y-3">
        <Input type="email" required autoComplete="email" placeholder="toi@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" />
        <Input type="password" required minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? 'Mot de passe (6 caractères ou plus)' : 'Mot de passe'} value={password} onChange={(e) => setPassword(e.target.value)} className="h-10" />
        {error && <p className="text-[13px] text-rose-600">{error}</p>}
        {info && <p className="text-[13px] text-emerald-600">{info}</p>}
        <Button type="submit" className="w-full h-10" disabled={busy}>{busy ? 'Un instant…' : mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}</Button>
      </form>
      <p className="text-[11px] text-muted-foreground">Ton compte sert seulement à suivre tes campagnes, tes vidéos et tes gains.</p>
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error' | 'ok'; children: React.ReactNode }) {
  const cls = tone === 'error' ? 'border-rose-500/30 bg-rose-500/5 text-rose-600'
    : tone === 'warn' ? 'border-amber-500/30 bg-amber-500/5 text-amber-700 dark:text-amber-500'
      : tone === 'ok' ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-500'
        : 'border-primary/25 bg-primary/[0.04] text-foreground';
  return <div className={cn('rounded-lg border p-3 text-[13px]', cls)}>{children}</div>;
}
