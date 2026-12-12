'use client';

// Messages de l'espace créateurs, utilisés tels quels par le développeur et par le portail des
// créateurs. Copié de Discord (liste des salons « # » avec #annonces en lecture seule, messages
// groupés par auteur, séparateurs de jour, rôle « Équipe » en couleur, fils ouverts depuis un
// message dans un panneau à droite, Entrée envoie et Maj+Entrée va à la ligne, non lus en gras)
// et de Dub Partners « Messages » (discussion individuelle par partenaire, fiche du partenaire
// à droite). Captures : ref/discord-threads-faq.png, ref/discord-roles.png, ref/dub-messages-panneaux.png.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, AtSign, CornerDownRight, Hash, Lock, MessageSquare, MessagesSquare, Pencil, Plus, Send, Trash2, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { cdb, isMissingSchema, type Channel, type Message, type Thread } from '@/lib/creators';
import { Avatar, Field } from '@/components/creators/shared';

export type ChatMe = { userId: string; isOwner: boolean; memberId?: string | null };
export type ChatPerson = { id: string; name: string; handle?: string; approved: boolean };

const GROUP_MS = 7 * 60_000;

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Aujourd\'hui';
  if (d.toDateString() === yesterday.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) });
}
const hm = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const stamp = (iso: string) => {
  const l = dayLabel(iso);
  return l === 'Aujourd\'hui' || l === 'Hier' ? `${l} à ${hm(iso)}` : `${new Date(iso).toLocaleDateString('fr-FR')} ${hm(iso)}`;
};

function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"]+)/g);
  return (
    <>
      {parts.map((p, i) => (/^https?:\/\//.test(p)
        ? <a key={i} href={p} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline break-all">{p}</a>
        : <span key={i}>{p}</span>))}
    </>
  );
}

// Zone de saisie de Discord : Entrée envoie, Maj+Entrée va à la ligne, hauteur qui suit le texte.
function Composer({ placeholder, disabledNote, onSend, autoFocus }: {
  placeholder: string; disabledNote?: string; onSend: (body: string) => Promise<boolean>; autoFocus?: boolean;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);
  if (disabledNote) {
    return <div className="m-3 rounded-lg bg-muted/60 px-3 py-2.5 text-[12px] text-muted-foreground flex items-center gap-2"><Lock className="h-3.5 w-3.5 shrink-0" />{disabledNote}</div>;
  }
  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const ok = await onSend(body);
    setBusy(false);
    if (ok) { setText(''); ref.current?.focus(); }
  };
  return (
    <div className="m-3 flex items-end gap-2 rounded-lg border border-border/60 bg-background px-3 py-2 focus-within:border-primary/40">
      <textarea
        ref={ref}
        rows={1}
        value={text}
        autoFocus={autoFocus}
        maxLength={4000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
        }}
        placeholder={placeholder}
        className="flex-1 resize-none bg-transparent text-[14px] leading-6 outline-none placeholder:text-muted-foreground/70 max-h-[200px]"
      />
      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => void send()} disabled={busy || !text.trim()} aria-label="Envoyer">
        <Send className="h-4 w-4" />
      </Button>
    </div>
  );
}

function MessageRow({
  m, compact, me, replies, lastReply, onThread, onEdit, onDelete,
}: {
  m: Message; compact: boolean; me: ChatMe; replies?: number; lastReply?: string;
  onThread?: () => void; onEdit: (body: string) => Promise<boolean>; onDelete: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.body);
  const [confirm, setConfirm] = useState(false);
  const mine = m.author_id === me.userId;
  const deleted = !!m.deleted_at;
  const canDelete = !deleted && (mine || me.isOwner);

  return (
    <div tabIndex={0} className={cn('group relative flex gap-3 px-4 hover:bg-muted/40 focus-within:bg-muted/40 outline-none', compact ? 'py-0.5' : 'pt-3 pb-0.5')}>
      <div className="w-9 shrink-0 flex justify-center">
        {compact
          ? <span className="text-[10px] text-muted-foreground/70 tabular-nums opacity-0 group-hover:opacity-100 leading-6">{hm(m.created_at)}</span>
          : <Avatar name={m.author_name} owner={m.from_owner} size={36} />}
      </div>
      <div className="min-w-0 flex-1">
        {!compact && (
          <p className="flex items-baseline gap-2 flex-wrap">
            <span className={cn('text-[14px] font-semibold', m.from_owner && 'text-primary')}>{m.author_name}</span>
            {m.from_owner && <span className="rounded bg-primary/10 text-primary px-1.5 text-[10px] font-semibold uppercase tracking-wide">Équipe</span>}
            <span className="text-[11px] text-muted-foreground">{stamp(m.created_at)}</span>
          </p>
        )}
        {editing ? (
          <div className="mt-1 space-y-1.5">
            <Textarea
              value={draft}
              autoFocus
              rows={2}
              maxLength={4000}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Escape') { setEditing(false); setDraft(m.body); }
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (draft.trim() && await onEdit(draft.trim())) setEditing(false); }
              }}
              className="text-[14px]"
            />
            <p className="text-[11px] text-muted-foreground">Échap pour annuler · Entrée pour enregistrer</p>
          </div>
        ) : deleted ? (
          <p className="text-[13px] italic text-muted-foreground">Message supprimé</p>
        ) : (
          <p className="text-[14px] leading-6 whitespace-pre-wrap break-words">
            <Linkified text={m.body} />
            {m.edited_at && <span className="text-[10px] text-muted-foreground ml-1">(modifié)</span>}
          </p>
        )}
        {!!replies && onThread && (
          <button type="button" onClick={onThread} className="mt-1 mb-1 inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-card px-2 py-1 text-[12px] hover:border-primary/40">
            <CornerDownRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-primary font-medium">{replies} réponse{replies > 1 ? 's' : ''}</span>
            {lastReply && <span className="text-muted-foreground">· {stamp(lastReply)}</span>}
          </button>
        )}
      </div>
      {!editing && !deleted && (
        <div className="absolute right-3 -top-3 z-[1] flex items-center rounded-md border border-border/60 bg-card shadow-sm opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity">
          {confirm ? (
            <div className="flex items-center gap-1 px-2 py-1 text-[12px]">
              <span>Supprimer ?</span>
              <button type="button" className="text-rose-600 font-medium px-1" onClick={async () => { await onDelete(); setConfirm(false); }}>Oui</button>
              <button type="button" className="text-muted-foreground px-1" onClick={() => setConfirm(false)}>Non</button>
            </div>
          ) : (
            <>
              {onThread && (
                <button type="button" title="Répondre dans un fil" onClick={onThread} className="p-1.5 text-muted-foreground hover:text-foreground"><MessageSquare className="h-3.5 w-3.5" /></button>
              )}
              {mine && <button type="button" title="Modifier" onClick={() => { setDraft(m.body); setEditing(true); }} className="p-1.5 text-muted-foreground hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>}
              {canDelete && <button type="button" title="Supprimer" onClick={() => setConfirm(true)} className="p-1.5 text-muted-foreground hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MessageList({ items, me, counts, onThread, onEdit, onDelete, empty }: {
  items: Message[]; me: ChatMe;
  counts?: Map<string, { n: number; last: string }>;
  onThread?: (m: Message) => void;
  onEdit: (m: Message, body: string) => Promise<boolean>;
  onDelete: (m: Message) => Promise<void>;
  empty: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastId = items[items.length - 1]?.id;
  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lastId, items.length]);
  return (
    <div
      ref={ref}
      onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
      className="flex-1 min-h-0 overflow-y-auto scrollbar-macos pb-3"
    >
      {items.length === 0 ? empty : items.map((m, i) => {
        const prev = items[i - 1];
        const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
        const compact = !newDay && !!prev && prev.author_id === m.author_id && !prev.deleted_at
          && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < GROUP_MS;
        const c = counts?.get(m.id);
        return (
          <div key={m.id}>
            {newDay && (
              <div className="flex items-center gap-3 px-4 pt-4 pb-1">
                <div className="h-px flex-1 bg-border/60" />
                <span className="text-[11px] font-medium text-muted-foreground first-letter:uppercase">{dayLabel(m.created_at)}</span>
                <div className="h-px flex-1 bg-border/60" />
              </div>
            )}
            <MessageRow
              m={m}
              compact={compact}
              me={me}
              replies={c?.n}
              lastReply={c?.last}
              onThread={onThread ? () => onThread(m) : undefined}
              onEdit={(b) => onEdit(m, b)}
              onDelete={() => onDelete(m)}
            />
          </div>
        );
      })}
    </div>
  );
}

export function CreatorChat({
  campaign, appName, me, people, initialMember, aside, className,
}: {
  campaign: { id: string; status: string; title: string };
  appName: string;
  me: ChatMe;
  /** Créateurs de la campagne (côté développeur) : noms des discussions individuelles. */
  people?: ChatPerson[];
  /** Ouvre la discussion individuelle de ce créateur (lien « Écrire » de sa fiche). */
  initialMember?: string | null;
  /** Fiche affichée à droite d'une discussion individuelle (Dub Messages). */
  aside?: (memberId: string) => React.ReactNode;
  className?: string;
}) {
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Record<string, Message[]>>({});
  const [threads, setThreads] = useState<Record<string, Thread[]>>({});
  const [reads, setReads] = useState<Record<string, string>>({});
  const [latest, setLatest] = useState<Record<string, string>>({});
  const [thread, setThread] = useState<string | null>(null);
  const [mobileChat, setMobileChat] = useState(false);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [newDmOpen, setNewDmOpen] = useState(false);
  const opened = useRef(false);

  const loadChannels = useCallback(async () => {
    const { data, error: e } = await cdb.from('creator_channels').select('*').eq('campaign_id', campaign.id)
      .order('position', { ascending: true }).order('created_at', { ascending: true });
    if (e) { if (isMissingSchema(e)) setMissing(true); else setError(e.message); return [] as Channel[]; }
    setChannels(data as Channel[]);
    return data as Channel[];
  }, [campaign.id]);

  const loadMeta = useCallback(async () => {
    const [r, l] = await Promise.all([
      cdb.from('creator_reads').select('channel_id, last_read_at').eq('user_id', me.userId),
      cdb.from('creator_messages').select('channel_id, created_at, author_id').eq('campaign_id', campaign.id).neq('author_id', me.userId)
        .order('created_at', { ascending: false }).limit(300),
    ]);
    if (!r.error) setReads(Object.fromEntries(((r.data ?? []) as { channel_id: string; last_read_at: string }[]).map((x) => [x.channel_id, x.last_read_at])));
    if (!l.error) {
      const out: Record<string, string> = {};
      for (const x of (l.data ?? []) as { channel_id: string; created_at: string }[]) if (!out[x.channel_id]) out[x.channel_id] = x.created_at;
      setLatest(out);
    }
  }, [campaign.id, me.userId]);

  const loadChannel = useCallback(async (id: string) => {
    const [m, t] = await Promise.all([
      cdb.from('creator_messages').select('*').eq('channel_id', id).order('created_at', { ascending: true }).limit(1500),
      cdb.from('creator_threads').select('*').eq('channel_id', id),
    ]);
    if (m.error) { if (isMissingSchema(m.error)) setMissing(true); else setError(m.error.message); return; }
    setMsgs((s) => ({ ...s, [id]: m.data as Message[] }));
    if (!t.error) setThreads((s) => ({ ...s, [id]: t.data as Thread[] }));
  }, []);

  const markRead = useCallback(async (id: string) => {
    const now = new Date().toISOString();
    setReads((s) => ({ ...s, [id]: now }));
    await cdb.from('creator_reads').upsert({ user_id: me.userId, channel_id: id, last_read_at: now }, { onConflict: 'user_id,channel_id' });
  }, [me.userId]);

  const openDm = useCallback(async (memberId: string) => {
    const { data, error: e } = await cdb.rpc('creator_open_dm', { p_member: memberId });
    if (e) { setError(e.message); return; }
    await loadChannels();
    setActive(data as string);
    setThread(null);
    setMobileChat(true);
  }, [loadChannels]);

  // Premier chargement : salons, non lus, puis le salon de départ (#général, ou la discussion demandée).
  useEffect(() => {
    opened.current = false;
    setChannels(null); setActive(null); setMsgs({}); setThreads({}); setThread(null);
    void (async () => {
      const list = await loadChannels();
      await loadMeta();
      if (opened.current) return;
      opened.current = true;
      if (initialMember) {
        const dm = list.find((c) => c.kind === 'dm' && c.member_id === initialMember);
        if (dm) { setActive(dm.id); setMobileChat(true); } else void openDm(initialMember);
        return;
      }
      const start = list.find((c) => c.kind === 'channel' && !c.owner_only) ?? list[0];
      if (start) setActive(start.id);
    })();
  }, [campaign.id, initialMember, loadChannels, loadMeta, openDm]);

  useEffect(() => { if (active) void loadChannel(active).then(() => markRead(active)); }, [active, loadChannel, markRead]);

  // En direct (Supabase Realtime, filtré par la RLS), avec un relevé toutes les 20 s en secours.
  useEffect(() => {
    const ch = supabase.channel(`creators-chat-${campaign.id}-${me.userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'creator_messages', filter: `campaign_id=eq.${campaign.id}` }, (payload) => {
        const row = payload.new as Message;
        if (!row?.id) return;
        setMsgs((s) => {
          const list = s[row.channel_id];
          if (!list) return s;
          const i = list.findIndex((x) => x.id === row.id);
          return { ...s, [row.channel_id]: i >= 0 ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row] };
        });
        if (payload.eventType === 'INSERT' && row.author_id !== me.userId) setLatest((s) => ({ ...s, [row.channel_id]: row.created_at }));
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [campaign.id, me.userId]);
  useEffect(() => {
    const t = setInterval(() => {
      if (document.hidden) return;
      void loadMeta();
      if (active) void loadChannel(active);
    }, 20_000);
    return () => clearInterval(t);
  }, [active, loadChannel, loadMeta]);
  // Message reçu dans le salon ouvert : il est lu.
  useEffect(() => {
    if (active && latest[active] && (!reads[active] || latest[active] > reads[active])) void markRead(active);
  }, [active, latest, reads, markRead]);

  const peopleById = useMemo(() => new Map((people ?? []).map((p) => [p.id, p])), [people]);
  const current = channels?.find((c) => c.id === active) ?? null;
  const list = useMemo(() => (active ? msgs[active] : undefined), [active, msgs]);
  const roots = useMemo(() => (list ?? []).filter((m) => !m.parent_id), [list]);
  const counts = useMemo(() => {
    const out = new Map<string, { n: number; last: string }>();
    for (const m of list ?? []) {
      if (!m.parent_id) continue;
      const c = out.get(m.parent_id);
      out.set(m.parent_id, { n: (c?.n ?? 0) + 1, last: m.created_at > (c?.last ?? '') ? m.created_at : c!.last });
    }
    return out;
  }, [list]);
  const rootMsg = thread ? (list ?? []).find((m) => m.id === thread) ?? null : null;
  const replies = useMemo(() => (thread ? (list ?? []).filter((m) => m.parent_id === thread) : []), [list, thread]);
  const threadTitle = (id: string) => (active ? threads[active]?.find((t) => t.message_id === id)?.title : '') || '';

  const ended = campaign.status === 'ended';
  const readOnlyNote = !current ? undefined
    : current.owner_only && !me.isOwner ? `Seule l'équipe ${appName} écrit dans #${current.name}.`
      : ended && !me.isOwner ? 'La campagne est terminée : les messages restent lisibles.'
        : undefined;

  const send = async (body: string, parent?: string | null): Promise<boolean> => {
    if (!current) return false;
    setError('');
    const { data, error: e } = await cdb.from('creator_messages')
      .insert({ channel_id: current.id, campaign_id: campaign.id, author_id: me.userId, body, parent_id: parent ?? null })
      .select('*').single();
    if (e) { setError(e.message); return false; }
    const row = data as Message;
    setMsgs((s) => ({ ...s, [row.channel_id]: (s[row.channel_id] ?? []).some((x) => x.id === row.id) ? s[row.channel_id] : [...(s[row.channel_id] ?? []), row] }));
    if (parent && !(threads[current.id] ?? []).some((t) => t.message_id === parent)) {
      const root = (list ?? []).find((m) => m.id === parent);
      const t = { message_id: parent, channel_id: current.id, title: (root?.body ?? '').split('\n')[0].slice(0, 80), created_by: me.userId };
      const { error: te } = await cdb.from('creator_threads').insert(t);
      if (!te) setThreads((s) => ({ ...s, [current.id]: [...(s[current.id] ?? []), { ...t, created_at: row.created_at }] }));
    }
    return true;
  };
  const edit = async (m: Message, body: string): Promise<boolean> => {
    const { data, error: e } = await cdb.from('creator_messages').update({ body }).eq('id', m.id).select('*').single();
    if (e) { setError(e.message); return false; }
    const row = data as Message;
    setMsgs((s) => ({ ...s, [row.channel_id]: (s[row.channel_id] ?? []).map((x) => (x.id === row.id ? row : x)) }));
    return true;
  };
  const remove = async (m: Message) => {
    const { data, error: e } = await cdb.from('creator_messages').update({ deleted_at: new Date().toISOString() }).eq('id', m.id).select('*').single();
    if (e) { setError(e.message); return; }
    const row = data as Message;
    setMsgs((s) => ({ ...s, [row.channel_id]: (s[row.channel_id] ?? []).map((x) => (x.id === row.id ? row : x)) }));
  };

  if (missing) {
    return <div className="rounded-xl border border-border/50 bg-card p-6 text-[13px] text-muted-foreground">Les messages ne sont pas encore installés (migration à appliquer).</div>;
  }

  const unread = (c: Channel) => !!latest[c.id] && (!reads[c.id] || latest[c.id] > reads[c.id]) && c.id !== active;
  const rooms = (channels ?? []).filter((c) => c.kind === 'channel');
  const dms = (channels ?? []).filter((c) => c.kind === 'dm');
  const dmName = (c: Channel) => (me.isOwner ? peopleById.get(c.member_id ?? '')?.name ?? 'Créateur' : `Équipe ${appName}`);
  const withoutDm = (people ?? []).filter((p) => p.approved && !dms.some((d) => d.member_id === p.id));
  const choose = (id: string) => { setActive(id); setThread(null); setMobileChat(true); };

  const sidebar = (
    <nav className={cn('w-full md:w-60 shrink-0 border-r border-border/50 bg-muted/20 flex flex-col min-h-0', mobileChat && 'hidden md:flex')}>
      <div className="px-4 h-12 flex items-center border-b border-border/50">
        <p className="text-[13px] font-semibold truncate">{campaign.title}</p>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-macos p-2 space-y-4">
        <div>
          <div className="flex items-center justify-between px-2 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Salons</span>
            {me.isOwner && (
              <button type="button" onClick={() => setCreating(true)} className="text-muted-foreground hover:text-foreground" title="Créer un salon" aria-label="Créer un salon"><Plus className="h-3.5 w-3.5" /></button>
            )}
          </div>
          {channels === null ? (
            <div className="space-y-1 px-2">{[0, 1].map((i) => <div key={i} className="h-7 rounded bg-muted animate-pulse" />)}</div>
          ) : rooms.map((c) => (
            <div key={c.id}>
              <button
                type="button"
                onClick={() => choose(c.id)}
                className={cn('w-full flex items-center gap-1.5 rounded-md px-2 h-8 text-[14px] text-left transition-colors',
                  c.id === active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                  unread(c) && 'text-foreground font-semibold')}
              >
                <Hash className="h-4 w-4 shrink-0 opacity-70" />
                <span className="truncate flex-1">{c.name}</span>
                {c.owner_only && <Lock className="h-3 w-3 opacity-60" />}
                {unread(c) && <span className="h-2 w-2 rounded-full bg-primary" />}
              </button>
              {c.id === active && (threads[c.id] ?? []).length > 0 && (
                <div className="ml-4 border-l border-border/60 pl-2 my-0.5 space-y-0.5">
                  {(threads[c.id] ?? []).slice(-5).map((t) => (
                    <button key={t.message_id} type="button" onClick={() => { setThread(t.message_id); setMobileChat(true); }}
                      className={cn('w-full flex items-center gap-1.5 rounded px-1.5 h-7 text-[12px] text-left', thread === t.message_id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                      <CornerDownRight className="h-3 w-3 shrink-0" /><span className="truncate">{t.title || 'Fil'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <div>
          <div className="flex items-center justify-between px-2 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Messages privés</span>
            {me.isOwner && (
              <Popover open={newDmOpen} onOpenChange={setNewDmOpen}>
                <PopoverTrigger asChild>
                  <button type="button" className="text-muted-foreground hover:text-foreground" title="Écrire à un créateur" aria-label="Écrire à un créateur"><Plus className="h-3.5 w-3.5" /></button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 p-1">
                  {withoutDm.length === 0 ? (
                    <p className="p-3 text-[12px] text-muted-foreground">Tous tes créateurs acceptés ont déjà une discussion.</p>
                  ) : withoutDm.map((p) => (
                    <button key={p.id} type="button" onClick={() => { setNewDmOpen(false); void openDm(p.id); }}
                      className="w-full flex items-center gap-2 rounded px-2 py-1.5 text-[13px] hover:bg-accent text-left">
                      <Avatar name={p.name} size={22} /><span className="truncate flex-1">{p.name}</span>
                      {p.handle && <span className="text-[11px] text-muted-foreground">@{p.handle}</span>}
                    </button>
                  ))}
                </PopoverContent>
              </Popover>
            )}
          </div>
          {dms.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => choose(c.id)}
              className={cn('w-full flex items-center gap-2 rounded-md px-2 h-9 text-[14px] text-left transition-colors',
                c.id === active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                unread(c) && 'text-foreground font-semibold')}
            >
              <Avatar name={dmName(c)} owner={!me.isOwner} size={22} />
              <span className="truncate flex-1">{dmName(c)}</span>
              {unread(c) && <span className="h-2 w-2 rounded-full bg-primary" />}
            </button>
          ))}
          {!me.isOwner && dms.length === 0 && me.memberId && (
            <button type="button" onClick={() => void openDm(me.memberId!)}
              className="w-full flex items-center gap-2 rounded-md px-2 h-9 text-[14px] text-muted-foreground hover:bg-accent/60 hover:text-foreground text-left">
              <Avatar name={`Équipe ${appName}`} owner size={22} /><span className="truncate">Équipe {appName}</span>
            </button>
          )}
          {me.isOwner && dms.length === 0 && channels !== null && (
            <p className="px-2 py-1 text-[12px] text-muted-foreground/80">Aucune discussion. « + » pour écrire à un créateur accepté.</p>
          )}
        </div>
      </div>
    </nav>
  );

  const header = current && (
    <div className="h-12 px-3 md:px-4 flex items-center gap-2 border-b border-border/50 shrink-0">
      <button type="button" className="md:hidden p-1 -ml-1 text-muted-foreground" onClick={() => setMobileChat(false)} aria-label="Retour aux salons"><ArrowLeft className="h-4 w-4" /></button>
      {current.kind === 'dm' ? <AtSign className="h-4 w-4 text-muted-foreground shrink-0" /> : <Hash className="h-4 w-4 text-muted-foreground shrink-0" />}
      <p className="text-[14px] font-semibold truncate">{current.kind === 'dm' ? dmName(current) : current.name}</p>
      {current.kind === 'channel' && current.topic && (
        <>
          <span className="hidden sm:block h-5 w-px bg-border mx-1" />
          <p className="hidden sm:block text-[12px] text-muted-foreground truncate">{current.topic}</p>
        </>
      )}
    </div>
  );

  const emptyChannel = current && (
    <div className="px-4 pt-8 pb-4">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent mb-3">
        {current.kind === 'dm' ? <MessagesSquare className="h-6 w-6 text-muted-foreground" /> : <Hash className="h-6 w-6 text-muted-foreground" />}
      </span>
      <p className="text-[18px] font-semibold">{current.kind === 'dm' ? dmName(current) : `Bienvenue dans #${current.name}`}</p>
      <p className="text-[13px] text-muted-foreground mt-1">
        {current.kind === 'dm'
          ? (me.isOwner ? 'Le début de ta discussion privée avec ce créateur. Lui seul et toi la lisez.' : `Ta discussion privée avec l'équipe ${appName} : questions sur ta vidéo, tes vues ou ton paiement.`)
          : current.topic || 'Le début de ce salon.'}
      </p>
    </div>
  );

  const threadPanel = rootMsg && (
    <aside className="absolute inset-0 z-10 bg-card lg:static lg:z-auto lg:w-[360px] lg:shrink-0 lg:border-l border-border/50 flex flex-col min-h-0">
      <div className="h-12 px-3 flex items-center gap-2 border-b border-border/50 shrink-0">
        <MessageSquare className="h-4 w-4 text-muted-foreground shrink-0" />
        <p className="text-[14px] font-semibold truncate flex-1">{threadTitle(rootMsg.id) || rootMsg.body.split('\n')[0].slice(0, 60)}</p>
        <button type="button" onClick={() => setThread(null)} className="p-1 text-muted-foreground hover:text-foreground" aria-label="Fermer le fil"><X className="h-4 w-4" /></button>
      </div>
      <MessageList
        items={[rootMsg, ...replies]}
        me={me}
        onEdit={edit}
        onDelete={remove}
        empty={null}
      />
      {replies.length === 0 && <p className="px-4 pb-1 text-[12px] text-muted-foreground">Personne n&apos;a encore répondu dans ce fil.</p>}
      <Composer key={`t-${rootMsg.id}`} placeholder="Répondre dans le fil" disabledNote={readOnlyNote} onSend={(b) => send(b, rootMsg.id)} autoFocus />
    </aside>
  );

  return (
    <div className={cn('relative rounded-xl border border-border/50 bg-card overflow-hidden flex h-[calc(100dvh-300px)] min-h-[460px]', className)}>
      {sidebar}
      <section className={cn('flex-1 min-w-0 flex flex-col min-h-0', !mobileChat && 'hidden md:flex')}>
        {header}
        {error && <div className="mx-3 mt-3 rounded-lg border border-rose-500/30 bg-rose-500/5 p-2.5 text-[12px] text-rose-600 flex items-start gap-2"><span className="flex-1">{error}</span><button type="button" onClick={() => setError('')} aria-label="Fermer"><X className="h-3.5 w-3.5" /></button></div>}
        {!current ? (
          <div className="flex-1 flex items-center justify-center text-[13px] text-muted-foreground p-6 text-center">
            {channels === null ? 'Chargement des salons…' : 'Choisis un salon.'}
          </div>
        ) : list === undefined ? (
          <div className="flex-1 p-4 space-y-4">{[0, 1, 2].map((i) => <div key={i} className="flex gap-3"><div className="h-9 w-9 rounded-full bg-muted animate-pulse" /><div className="flex-1 space-y-2"><div className="h-3 w-32 rounded bg-muted animate-pulse" /><div className="h-3 w-3/4 rounded bg-muted animate-pulse" /></div></div>)}</div>
        ) : (
          <MessageList
            items={roots}
            me={me}
            counts={counts}
            onThread={current.kind === 'channel' ? (m) => setThread(m.id) : undefined}
            onEdit={edit}
            onDelete={remove}
            empty={emptyChannel}
          />
        )}
        {current && (
          <Composer
            key={current.id}
            placeholder={current.kind === 'dm' ? `Écrire à ${dmName(current)}` : `Envoyer un message dans #${current.name}`}
            disabledNote={readOnlyNote}
            onSend={(b) => send(b)}
          />
        )}
      </section>
      {threadPanel}
      {!rootMsg && aside && current?.kind === 'dm' && current.member_id && (
        <aside className="hidden xl:flex w-[300px] shrink-0 border-l border-border/50 flex-col min-h-0 overflow-y-auto scrollbar-macos">
          {aside(current.member_id)}
        </aside>
      )}
      <NewChannelDialog
        open={creating}
        onOpenChange={setCreating}
        onCreate={async (name, topic, ownerOnly) => {
          const position = Math.max(0, ...rooms.map((c) => c.position)) + 1;
          const { data, error: e } = await cdb.from('creator_channels')
            .insert({ campaign_id: campaign.id, kind: 'channel', name, topic, owner_only: ownerOnly, position }).select('*').single();
          if (e) return e.message;
          await loadChannels();
          choose((data as Channel).id);
          return null;
        }}
      />
    </div>
  );
}

// « Créer un salon » de Discord : nom en minuscules avec tirets, sujet, salon d'annonces.
function NewChannelDialog({ open, onOpenChange, onCreate }: {
  open: boolean; onOpenChange: (v: boolean) => void;
  onCreate: (name: string, topic: string, ownerOnly: boolean) => Promise<string | null>;
}) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [ownerOnly, setOwnerOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setName(''); setTopic(''); setOwnerOnly(false); setErr(''); setBusy(false); } }, [open]);
  const clean = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Créer un salon</DialogTitle>
          <DialogDescription>Tous les créateurs acceptés de la campagne le voient.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Nom du salon" hint={clean ? `#${clean}` : 'Par exemple : idées-de-vidéos, résultats, questions'}>
            <div className="relative">
              <Hash className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="nouveau-salon" className="pl-8" autoFocus maxLength={60} />
            </div>
          </Field>
          <Field label="Sujet (facultatif)">
            <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="À quoi sert ce salon" maxLength={200} />
          </Field>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3 cursor-pointer">
            <span>
              <span className="block text-[13px] font-medium">Salon d&apos;annonces</span>
              <span className="block text-[12px] text-muted-foreground">Seule l&apos;équipe y écrit, les créateurs lisent.</span>
            </span>
            <Switch checked={ownerOnly} onCheckedChange={setOwnerOnly} />
          </label>
          {err && <p className="text-[13px] text-rose-600">{err}</p>}
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Annuler</Button>
          <Button disabled={busy || !clean} onClick={async () => {
            setBusy(true); setErr('');
            const e = await onCreate(clean, topic.trim(), ownerOnly);
            setBusy(false);
            if (e) setErr(/duplicate|unique/i.test(e) ? 'Un salon porte déjà ce nom.' : e); else onOpenChange(false);
          }}>Créer le salon</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
