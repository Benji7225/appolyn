'use client';

// Carte « Prochain virement d'Apple ».
// Contenu copié d'Apple (Payments and Financial Reports : le montant en gros à gauche, la date
// du paiement en gros à droite, « Total Estimated Proceeds… the amount you actually receive may
// be different ») ; mise en scène copiée de Stripe (Payouts : « Total balance » en gros, puis deux
// colonnes de détail « Available to pay out » / « Next payout ») ; règle du virement à 0 copiée de
// Shopify (un montant sous le minimum reste en attente, il n'y a pas de virement ce jour-là).

import { CalendarClock, Info } from 'lucide-react';
import { InfoHint } from '@/components/dashboard/info-hint';
import { daysUntil, payoutStatus, THRESHOLD_DEFAULT_USD, type NextPayout } from '@/lib/apple-payouts';
import { capitalize, dayMedium, dayShort, eur, relativeDays } from '@/components/finance/format';

const ESTIMATE_NOTE =
  "Estimation. Le montant reçu peut changer avec le taux de change du jour du paiement et la retenue fiscale éventuelle (Apple : « the amount you actually receive may be different »).";

export function NextPayoutCard({ next, today, dataThrough }: { next: NextPayout; today: string; dataThrough?: string }) {
  const m = next.month;
  const running = m ? payoutStatus(m, today) === 'running' : false;

  return (
    <section className="rounded-xl border border-border bg-card card-pop p-5 md:p-6 mb-4" aria-label="Prochain virement d'Apple">
      <div className="flex items-center gap-2 flex-wrap">
        <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h2 className="text-sm font-medium">Prochain virement d&apos;Apple</h2>
        {m && (
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">Estimé</span>
        )}
      </div>

      {m && next.amount ? (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-3xl md:text-4xl font-semibold tracking-tight tabular-nums">≈ {eur(next.amount.value)}</p>
            <p className="text-sm text-muted-foreground mt-1">Mois fiscal de {m.label}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-2xl md:text-3xl font-semibold tracking-tight">{dayMedium(m.payDate)}</p>
            <p className="text-sm text-muted-foreground mt-1">
              {relativeDays(daysUntil(m.payDate, today))}
              {m.estimated && <span className="ml-1.5 text-amber-600">(date estimée)</span>}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-3xl md:text-4xl font-semibold tracking-tight text-muted-foreground">—</p>
          <p className="text-sm text-muted-foreground mt-1">
            Aucun virement prévu : pas de vente sur les mois fiscaux pas encore versés.
            {next.nextPayDay && <> Prochain jour de virement d&apos;Apple : {dayMedium(next.nextPayDay.payDate)}.</>}
          </p>
        </div>
      )}

      {next.skipped.map((s) => (
        <p key={s.key} className="mt-3 text-xs text-muted-foreground flex items-start gap-1.5">
          <Info className="h-3.5 w-3.5 mt-px shrink-0" aria-hidden />
          Pas de virement le {dayShort(s.payDate)} : aucune vente sur le mois fiscal de {s.label.split(' ')[0]} ({dayShort(s.start)} → {dayShort(s.end)}).
        </p>
      ))}

      <div className="mt-5 pt-4 border-t border-border/50 grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Pour les ventes du</p>
          {m ? (
            <>
              <p className="text-sm font-medium mt-1">{dayShort(m.start)} {m.start.slice(0, 4)} au {dayMedium(m.end)}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {running
                  ? `Mois en cours jusqu'au ${dayShort(m.end)} : le montant peut encore monter.`
                  : `${capitalize(m.label)}, clôturé le ${dayShort(m.end)}.`}
              </p>
            </>
          ) : <p className="text-sm font-medium mt-1">—</p>}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            En attente chez Apple
            <InfoHint text="Total des mois fiscaux pas encore versés (clôturés et mois en cours), en euros." />
          </p>
          <p className="text-sm font-medium mt-1 tabular-nums">{eur(next.pending)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Pour tout ton compte développeur</p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            Seuil de paiement
            <InfoHint text={`Apple ne vire que si le solde dépasse un minimum qui dépend du pays et de la devise de ta banque : 0,02 USD pour un compte en euros (France, zone euro, Suisse), ${THRESHOLD_DEFAULT_USD} USD pour les pays hors de sa liste. En dessous, le montant passe au virement suivant.`} />
          </p>
          <p className="text-sm font-medium mt-1">
            {next.amount && next.amount.value > 0 ? 'Atteint pour une banque en euros' : 'Rien à virer pour le moment'}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Minimum : 0,02 USD (compte en euros)</p>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
        {dataThrough && <span>Ventes lues jusqu&apos;au {dayShort(dataThrough)}</span>}
        {dataThrough && <span aria-hidden>·</span>}
        <span>
          {next.amount?.source === 'finance' ? "D'après le rapport financier d'Apple" : "Estimé d'après tes rapports de ventes"}, montants en euros
        </span>
        <InfoHint text={ESTIMATE_NOTE} />
      </p>
    </section>
  );
}

// Squelette à la forme exacte de la carte (Stripe) : titre, gros montant, date à droite, trois colonnes.
export function NextPayoutSkeleton() {
  const bar = 'rounded-md bg-muted animate-pulse';
  return (
    <div className="rounded-xl border border-border bg-card card-pop p-5 md:p-6 mb-4" aria-busy="true" aria-label="Chargement">
      <div className={`h-4 w-48 ${bar}`} />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div>
          <div className={`h-9 w-40 ${bar}`} />
          <div className={`h-3.5 w-44 mt-2 ${bar}`} />
        </div>
        <div className="sm:flex sm:flex-col sm:items-end">
          <div className={`h-8 w-36 ${bar}`} />
          <div className={`h-3.5 w-24 mt-2 ${bar}`} />
        </div>
      </div>
      <div className="mt-5 pt-4 border-t border-border/50 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div className={`h-3 w-24 ${bar}`} />
            <div className={`h-4 w-36 mt-2 ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
