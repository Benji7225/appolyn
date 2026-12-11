-- 11/12/2026 : cache des rapports Apple déjà lus, pour qu'Analytics s'ouvre vite et
-- que la période choisie change vraiment les chiffres.
-- Un rapport quotidien publié par Apple ne change plus : on le lit une seule fois.
-- Seule la fonction asc-proxy (clé service) lit et écrit ces tables : RLS activé,
-- aucune politique, donc aucun accès depuis le navigateur.

-- Rapports App Analytics (« App Store Discovery and Engagement ») : un par jour traité.
create table if not exists public.asc_analytics_instances (
  instance_id text primary key,
  asc_app_id text not null,
  processing_date date not null,
  days jsonb not null default '{}'::jsonb,   -- { "2026-12-10": { "impressions": 114, "pageViews": 10 } }
  created_at timestamptz not null default now()
);
create index if not exists asc_analytics_instances_app_date
  on public.asc_analytics_instances (asc_app_id, processing_date);
alter table public.asc_analytics_instances enable row level security;

-- Rapports de ventes quotidiens (SUBSCRIPTION, SUBSCRIPTION_EVENT…), colonnes utiles seulement.
create table if not exists public.asc_report_days (
  vendor_number text not null,
  report_type text not null,
  day date not null,
  rows jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  primary key (vendor_number, report_type, day)
);
alter table public.asc_report_days enable row level security;
