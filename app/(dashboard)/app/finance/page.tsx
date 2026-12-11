'use client';

import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
// ── Trésorerie ────────────────────────────────────────────────────────────────
// « Quand Apple me paie, et combien ? » pour tout le compte développeur (Apple vire par
// compte, pas par app). Chaque élément est copié d'un produit réel (voir chaque composant) :
//  - carte « Prochain virement » : Apple (Payments and Financial Reports) + Stripe (Payouts) ;
//  - tableau « Mois fiscaux » : Stripe (forme) + Appfigures (Estimé / Réel / Versé) + Apple (devises) ;
//  - calendrier fiscal : Appfigures (mini-calendriers, jours de virement, bulles) + Apple (‹ ›).
// Dates : tables publiées (`lib/fiscal-calendar.ts`), plus de calcul 5-4-4.
// Montants : estimé = rapports de ventes (asc-proxy get-sales, convertis devise par devise) ;
// réel = rapport financier d'Apple (asc-proxy get-finance-report) ; versé = App Store Connect seul.
// Le simulateur « Avancer ta trésorerie » est retiré tant qu'aucun partenaire n'existe : Stripe
// n'affiche son offre Capital que quand une offre existe pour le compte.

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getCache, setCache } from '@/lib/cache';
import { PageHeader, EmptyState } from '@/components/dashboard/shell';
import {
  nextPayout, payoutStatus, startedMonths,
  type FinanceReport, type MonthAmounts, type SalesSummary,
} from '@/lib/apple-payouts';
import { NextPayoutCard, NextPayoutSkeleton } from '@/components/finance/next-payout-card';
import { FiscalMonthsTable, FiscalMonthsSkeleton, monthStatus } from '@/components/finance/fiscal-months-table';
import { FiscalCalendarDialog } from '@/components/finance/fiscal-calendar-dialog';

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Exécute `fn` sur chaque élément, `limit` à la fois (on ne martèle pas Apple).
async function pool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  const worker = async () => { while (i < items.length) { const x = items[i++]; await fn(x); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export default function FinancePage() {
  const today = new Date().toISOString().slice(0, 10);
  const months = useMemo(() => startedMonths(today), [today]); // du plus récent au plus ancien

  const [hasCreds, setHasCreds] = useState<boolean | null>(null);
  const [amounts, setAmounts] = useState<Record<string, MonthAmounts>>({});
  const [failure, setFailure] = useState<'' | 'vendor' | 'read'>('');
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: creds } = await supabase.from('asc_credentials').select('id').maybeSingle();
      setHasCreds(!!creds);
    })();
  }, []);

  useEffect(() => {
    if (!hasCreds) return;
    let cancelled = false;
    const put = (key: string, patch: Partial<MonthAmounts>) => {
      if (!cancelled) setAmounts((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
    };
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const call = async <T,>(action: string, body: unknown): Promise<T> => {
        const r = await fetch(`${ASC_PROXY_URL}?action=${action}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session?.access_token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const j = await r.json() as T & { error?: string };
        if (j.error) throw new Error(j.error);
        return j;
      };

      await pool(months, 4, async (m) => {
        // Estimé : rapports de ventes du mois fiscal, compte entier (pas d'ascAppId). Fin plafonnée à hier côté serveur.
        const sKey = `treso:sales:${m.key}:${today}`;
        let sales = getCache<SalesSummary>(sKey) ?? null;
        if (!sales) {
          try {
            sales = await call<SalesSummary>('get-sales', { range: 'custom', compare: 'none', from: m.start, to: m.end });
            setCache(sKey, sales);
          } catch (e) {
            if (/vendor number/i.test((e as Error).message)) { if (!cancelled) setFailure('vendor'); }
            put(m.key, { sales: null, finance: null });
            return;
          }
        }
        put(m.key, { sales });

        // Réel : rapport financier d'Apple, seulement pour un mois clôturé où il s'est passé quelque chose.
        if (payoutStatus(m, today) === 'running') { put(m.key, { finance: null }); return; }
        if (sales.totalRevenue === 0 && sales.totalDownloads === 0) {
          put(m.key, { finance: { month: m.apiMonth, available: false } });
          return;
        }
        const fKey = `treso:fin:${m.key}:${today}`;
        let finance = getCache<FinanceReport>(fKey) ?? null;
        if (!finance) {
          try {
            finance = await call<FinanceReport>('get-finance-report', { month: m.apiMonth });
            setCache(fKey, finance);
          } catch { finance = null; }
        }
        put(m.key, { finance });
      });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCreds, today]);

  useEffect(() => {
    if (months.length > 0 && months.every((m) => amounts[m.key]?.sales === null) && failure === '') setFailure('read');
  }, [amounts, months, failure]);

  const next = nextPayout(today, amounts);
  const salesLoaded = months.every((m) => amounts[m.key]?.sales !== undefined);
  const dataThrough = months.map((m) => amounts[m.key]?.sales?.dataThrough).find(Boolean);

  // Historique : du mois en cours jusqu'au plus ancien mois où il s'est passé quelque chose (au moins 3 lignes).
  const visible = useMemo(() => {
    if (!salesLoaded) return [];
    let last = -1;
    months.forEach((m, i) => {
      const s = amounts[m.key]?.sales;
      if (s && (s.totalRevenue !== 0 || s.totalDownloads !== 0)) last = i;
    });
    return months.slice(0, Math.max(last + 1, Math.min(3, months.length)));
  }, [salesLoaded, months, amounts]);

  const exportCsv = () => {
    const f = (n: number | null | undefined) => (typeof n === 'number' ? n.toFixed(2).replace('.', ',') : '');
    const head = 'mois_fiscal;debut;fin;date_virement;date_estimee;statut;estime_eur;reel_eur;verse_eur';
    const lines = visible.map((m) => {
      const a = amounts[m.key];
      const real = a?.finance?.available ? a.finance.totalRevenue : null;
      return [m.label, m.start, m.end, m.payDate, m.estimated ? 'oui' : 'non', monthStatus(m, today, a).text, f(a?.sales?.totalRevenue), f(real), ''].join(';');
    });
    const blob = new Blob(['﻿' + [head, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `tresorerie-apple-${today}.csv`; link.click();
    URL.revokeObjectURL(url);
  };

  const header = <PageHeader title="Trésorerie" description="Quand Apple te paie, et combien. Pour tout ton compte développeur, montants en euros." />;

  if (hasCreds === false || failure === 'vendor') {
    return (
      <div className="p-4 md:p-8">
        {header}
        <EmptyState
          icon={Lock}
          title={hasCreds === false ? 'Connecte App Store Connect' : 'Ajoute ton numéro de fournisseur'}
          description="Appolyn lit tes rapports de ventes et tes rapports financiers pour annoncer le prochain virement d'Apple. Il faut ta clé API et ton numéro de fournisseur (Sales and Trends) dans les réglages."
          action={<Link href="/app/settings/app-store-connect" className="text-sm font-medium underline underline-offset-4">Ouvrir les réglages</Link>}
        />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8">
      {header}

      {failure === 'read' && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 text-sm text-rose-500 mb-4">
          Impossible de lire tes rapports de ventes App Store Connect pour le moment. Réessaie dans quelques minutes.
        </div>
      )}

      {hasCreds === null || !next.ready ? <NextPayoutSkeleton /> : <NextPayoutCard next={next} today={today} dataThrough={dataThrough} />}

      {hasCreds === null || !salesLoaded ? <FiscalMonthsSkeleton /> : (
        <FiscalMonthsTable
          months={visible}
          today={today}
          amounts={amounts}
          onOpenCalendar={() => setCalendarOpen(true)}
          onExport={exportCsv}
        />
      )}

      <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground leading-relaxed">
        <p className="font-medium text-foreground mb-1">Comment lire ces chiffres</p>
        <ul className="list-disc pl-4 space-y-1">
          <li>Apple vire environ 33 jours après la fin de chaque mois fiscal (du dimanche au samedi, 4 ou 5 semaines), pour tout ton compte développeur.</li>
          <li>
            <strong className="font-medium text-foreground">Estimé</strong> vient de tes rapports de ventes quotidiens, <strong className="font-medium text-foreground">Réel</strong> du rapport financier d&apos;Apple publié après la clôture du mois.
            Le montant viré et le taux appliqué ne sont visibles que dans App Store Connect (Paiements et rapports financiers).
          </li>
          <li>Montants en euros : Appolyn ne connaît pas la devise de ta banque. Apple convertit le jour du paiement, le virement peut donc différer un peu (change, retenue fiscale, remboursements).</li>
        </ul>
      </div>

      <FiscalCalendarDialog
        open={calendarOpen}
        onOpenChange={setCalendarOpen}
        today={today}
        highlightKey={next.month?.key}
      />
    </div>
  );
}
