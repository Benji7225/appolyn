'use client';
// Constructeur de filtres des audiences, copié de RevenueCat Audiences (capture ref/revenuecat-audiences-filters.png) :
// lignes « si » puis « ou », chaque condition = [champ] [opérateur] [valeurs en puces avec ×] [×],
// « + Ajouter une condition » (ET dans le groupe), « + Ajouter un groupe » (OU entre groupes), « Tout effacer ».
import { useId, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  FIELDS, OP_LABEL, fieldInfo, fieldOptions, opsFor, optionLabel,
  type Cond, type Customer, type FieldId, type FilterSet, type Op,
} from '@/lib/customers/model';
import { countryName, flagEmoji } from '@/lib/countries-fr';
import { cn } from '@/lib/utils';

const sel = 'h-8 rounded-md border border-border bg-background px-2 text-[12px] focus:outline-none focus:ring-2 focus:ring-primary/30 min-w-0';

function newCond(field: FieldId = 'status'): Cond {
  const kind = fieldInfo(field).kind;
  return { field, op: opsFor(kind)[0], values: kind === 'bool' ? ['true'] : [] };
}

const labelFor = (field: FieldId, v: string) =>
  field === 'country' || field === 'storeCountry' ? `${flagEmoji(v)} ${countryName(v)}` : optionLabel(field, v);

function Values({ cond, customers, onChange }: { cond: Cond; customers: Customer[]; onChange: (c: Cond) => void }) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const kind = fieldInfo(cond.field).kind;
  const options = useMemo(() => fieldOptions(customers, cond.field, cond.key), [customers, cond.field, cond.key]);
  if (cond.op === 'isEmpty' || cond.op === 'isNotEmpty') return null;
  if (kind === 'bool') {
    return (
      <select className={sel} value={cond.values[0] ?? 'true'} onChange={(e) => onChange({ ...cond, values: [e.target.value] })} aria-label="Valeur">
        <option value="true">Oui</option><option value="false">Non</option>
      </select>
    );
  }
  if (cond.op === 'within') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px]">
        <input type="number" min={1} className={cn(sel, 'w-20')} value={cond.values[0] ?? ''} placeholder="30"
          onChange={(e) => onChange({ ...cond, values: [e.target.value] })} aria-label="Nombre de jours" />
        jours
      </span>
    );
  }
  if (cond.op === 'before' || cond.op === 'after') {
    return <input type="date" className={sel} value={cond.values[0] ?? ''} onChange={(e) => onChange({ ...cond, values: [e.target.value] })} aria-label="Date" />;
  }
  if (kind === 'number' || kind === 'text' || cond.op === 'contains') {
    return (
      <input type={kind === 'number' ? 'number' : 'text'} step="0.01" className={cn(sel, 'w-40')} value={cond.values[0] ?? ''}
        placeholder={kind === 'number' ? '0,00' : 'Valeur'} onChange={(e) => onChange({ ...cond, values: [e.target.value] })} aria-label="Valeur" />
    );
  }
  // Liste : puces + saisie avec suggestions (les valeurs qui existent chez tes clients).
  const add = (v: string) => {
    const t = v.trim();
    if (!t || cond.values.includes(t)) return;
    onChange({ ...cond, values: [...cond.values, t] });
    setDraft('');
  };
  const fixed = cond.field === 'status' || cond.field === 'autoRenew';
  return (
    <span className="inline-flex flex-wrap items-center gap-1 min-w-0">
      {cond.values.map((v) => (
        <span key={v} className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 h-6 text-[12px]">
          {labelFor(cond.field, v)}
          <button type="button" onClick={() => onChange({ ...cond, values: cond.values.filter((x) => x !== v) })} aria-label={`Retirer ${v}`}
            className="text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /></button>
        </span>
      ))}
      {fixed ? (
        <select className={sel} value="" onChange={(e) => add(e.target.value)} aria-label="Ajouter une valeur">
          <option value="">Choisir…</option>
          {options.filter((o) => !cond.values.includes(o.value)).map((o) => <option key={o.value} value={o.value}>{labelFor(cond.field, o.value)} ({o.count})</option>)}
        </select>
      ) : (
        <>
          <input list={id} className={cn(sel, 'w-36')} value={draft} placeholder="Valeur, puis Entrée"
            onChange={(e) => { const v = e.target.value; if (options.some((o) => o.value === v)) add(v); else setDraft(v); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(draft); } }} onBlur={() => add(draft)} aria-label="Ajouter une valeur" />
          <datalist id={id}>{options.slice(0, 50).map((o) => <option key={o.value} value={o.value}>{`${labelFor(cond.field, o.value)} (${o.count})`}</option>)}</datalist>
        </>
      )}
    </span>
  );
}

export function FilterBuilder({ value, onChange, customers }: { value: FilterSet; onChange: (f: FilterSet) => void; customers: Customer[] }) {
  const groups = value.groups.length ? value.groups : [{ conditions: [] as Cond[] }];
  const attrKeys = useMemo(() => Array.from(new Set(customers.flatMap((c) => Object.keys(c.attributes)))).sort(), [customers]);
  const setGroups = (g: FilterSet['groups']) => onChange({ groups: g.filter((x, i) => x.conditions.length > 0 || i === 0) });
  const setCond = (gi: number, ci: number, c: Cond) => setGroups(groups.map((g, i) => (i === gi ? { conditions: g.conditions.map((x, j) => (j === ci ? c : x)) } : g)));
  const removeCond = (gi: number, ci: number) => setGroups(groups.map((g, i) => (i === gi ? { conditions: g.conditions.filter((_, j) => j !== ci) } : g)));

  return (
    <div className="space-y-2">
      {groups.map((g, gi) => (
        <div key={gi}>
          {gi > 0 && <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground my-2">ou</p>}
          <div className="rounded-lg border border-border/60 bg-background/60 p-2.5 space-y-2">
            {g.conditions.length === 0 && <p className="text-[12px] text-muted-foreground">Aucune condition : tout le monde correspond.</p>}
            {g.conditions.map((c, ci) => {
              const kind = fieldInfo(c.field).kind;
              return (
                <div key={ci} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-6 text-[11px] font-medium text-muted-foreground shrink-0">{ci === 0 ? 'si' : 'et'}</span>
                  <select className={sel} value={c.field} onChange={(e) => setCond(gi, ci, newCond(e.target.value as FieldId))} aria-label="Champ">
                    {FIELDS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                  {kind === 'attribute' && (
                    <select className={sel} value={c.key ?? ''} onChange={(e) => setCond(gi, ci, { ...c, key: e.target.value, values: [] })} aria-label="Attribut">
                      <option value="">{attrKeys.length ? 'Choisir un attribut…' : 'Aucun attribut reçu'}</option>
                      {attrKeys.map((k) => <option key={k} value={k}>{k}</option>)}
                    </select>
                  )}
                  {kind !== 'bool' && (
                    <select className={sel} value={c.op} onChange={(e) => setCond(gi, ci, { ...c, op: e.target.value as Op, values: [] })} aria-label="Opérateur">
                      {opsFor(kind).map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}
                    </select>
                  )}
                  {kind === 'bool' && <span className="text-[12px] text-muted-foreground">est</span>}
                  <Values cond={c} customers={customers} onChange={(n) => setCond(gi, ci, n)} />
                  <button type="button" onClick={() => removeCond(gi, ci)} className="ml-auto h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent" aria-label="Retirer la condition">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
            <button type="button" onClick={() => setGroups(groups.map((x, i) => (i === gi ? { conditions: [...x.conditions, newCond()] } : x)))}
              className="inline-flex items-center gap-1 text-[12px] text-primary hover:underline">
              <Plus className="h-3.5 w-3.5" /> Ajouter une condition
            </button>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-4 pt-1">
        <button type="button" onClick={() => onChange({ groups: [...groups.filter((x) => x.conditions.length), { conditions: [newCond()] }] })}
          className="inline-flex items-center gap-1 text-[12px] text-primary hover:underline">
          <Plus className="h-3.5 w-3.5" /> Ajouter un groupe
        </button>
        <button type="button" onClick={() => onChange({ groups: [] })} className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
          <Trash2 className="h-3.5 w-3.5" /> Tout effacer
        </button>
      </div>
    </div>
  );
}
