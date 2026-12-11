'use client';

import Link from 'next/link';
import { HeartPulse, Smartphone, ArrowRight, Info } from 'lucide-react';
import { useDashboard } from '@/lib/app-context';
import { PageHeader, EmptyState, SkeletonBlock } from '@/components/dashboard/shell';
import { useAppHealth, healthColor, healthBar, healthVerdict } from '@/lib/use-app-health';

// Santé de l'app : UN score sur 100 et ce qui le fait bouger. 5 piliers, tous calculés sur des
// données réelles (checklist de lancement, langues publiées sur App Store Connect, note publique,
// date de la dernière version, suivi ASO). Un pilier sans donnée est « à connecter » et exclu du
// calcul : on n'invente jamais un chiffre.
export default function HealthPage() {
  const { selectedApp } = useDashboard();
  const { pillars, overall, weakest, settling } = useAppHealth(selectedApp?.id ?? '', selectedApp?.asc_app_id ?? '');

  if (!selectedApp) {
    return (
      <div className="p-4 md:p-8">
        <PageHeader title="Santé de l'app" description="Un score sur 100 et les leviers pour l'améliorer." />
        <EmptyState icon={Smartphone} title="Ajoute d'abord une app"
          description="Sélectionne une app pour voir sa santé : lancement, langues, note, mises à jour et suivi."
          action={<Link href="/app/settings/apps" className="text-sm text-primary hover:underline">Ouvrir Mes apps →</Link>} />
      </div>
    );
  }

  const measured = (pillars ?? []).filter((p) => p.score != null).length;
  const total = pillars?.length ?? 0;

  return (
    <div className="p-4 md:p-8 scrollbar-macos">
      <PageHeader
        title="Santé de l'app"
        description="Où en est ton app, en un coup d'œil, et quoi faire en premier. Le score ne compte que ce qu'on sait vraiment mesurer."
      />

      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="bg-card border border-border/40 rounded-xl p-6 flex flex-col items-center justify-center text-center">
            <p className="text-xs text-muted-foreground mb-1">Score de santé</p>
            {pillars === null || (settling && overall == null) ? (
              <p className="text-4xl font-semibold text-muted-foreground animate-pulse">…</p>
            ) : overall == null ? (
              <>
                <p className="text-4xl font-semibold text-muted-foreground">—</p>
                <p className="text-[11px] text-muted-foreground/70 mt-1">Connecte App Store Connect pour mesurer</p>
              </>
            ) : (
              <>
                <p className={`text-4xl font-semibold tabular-nums ${healthColor(overall)}`}>{overall}<span className="text-lg text-muted-foreground font-normal">/100</span></p>
                <p className="text-sm font-medium mt-1">{healthVerdict(overall)}</p>
                <p className="text-[11px] text-muted-foreground/70 mt-1">{measured} pilier{measured > 1 ? 's' : ''} mesuré{measured > 1 ? 's' : ''} sur {total}</p>
              </>
            )}
          </div>

          <div className="bg-card border border-border/40 rounded-xl p-6 flex flex-col justify-center">
            <p className="text-xs text-muted-foreground mb-1">À faire en premier</p>
            {weakest ? (
              <>
                <p className="text-sm font-medium">{weakest.label} <span className={`tabular-nums ${healthColor(weakest.score)}`}>· {weakest.score}/100</span></p>
                {weakest.fact && <p className="text-xs text-muted-foreground mt-0.5">{weakest.fact}</p>}
                <Link href={weakest.href} className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-3">
                  {weakest.cta} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{settling ? 'Calcul en cours…' : 'Dès qu\'un pilier est mesuré, ton levier le plus faible apparaît ici.'}</p>
            )}
          </div>
        </div>

        <div className="bg-card border border-border/40 rounded-xl divide-y divide-border/40">
          {(pillars ?? []).map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.key} className="p-4 flex gap-3">
                <div className="h-9 w-9 rounded-lg bg-accent flex items-center justify-center shrink-0"><Icon className="h-4 w-4 text-muted-foreground" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium truncate">{p.label}</p>
                    {p.pending ? (
                      <span className="text-xs text-muted-foreground animate-pulse shrink-0">Calcul…</span>
                    ) : p.score != null ? (
                      <span className={`text-sm font-semibold tabular-nums shrink-0 ${healthColor(p.score)}`}>{p.score}/100</span>
                    ) : (
                      <span className="text-xs text-muted-foreground shrink-0">À connecter</span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-accent overflow-hidden mt-2">
                    {p.score != null && <div className={`h-full ${healthBar(p.score)}`} style={{ width: `${p.score}%` }} />}
                  </div>
                  {p.fact && p.score != null && <p className="text-xs mt-1.5">{p.fact}</p>}
                  <p className="text-xs text-muted-foreground mt-1">{p.detail}</p>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <Link href={p.href} className="text-xs text-primary hover:underline">{p.cta} →</Link>
                    <span className="text-[11px] text-muted-foreground/60">poids {p.weight} %</span>
                  </div>
                </div>
              </div>
            );
          })}
          {pillars === null && <div className="p-4"><SkeletonBlock rows={5} className="border-0 p-0" /></div>}
        </div>

        <div className="rounded-xl border border-border/40 bg-card/50 p-4 flex gap-3 text-xs text-muted-foreground leading-relaxed">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            <HeartPulse className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />
            Appolyn ne mesure pas encore les plantages (crashs) : pour ça, regarde le rapport « Plantages » de Xcode Organizer, ou ajoute Crashlytics ou Sentry à ton app.
            Les seuils de fraîcheur (45, 90, 180, 365 jours) sont un repère Appolyn, pas une règle d&apos;Apple. Note et date de version viennent de l&apos;App Store public (États-Unis).
          </p>
        </div>
      </div>
    </div>
  );
}
