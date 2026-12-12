'use client';

// Saisie manuelle d'un relevé de vues (quand le relevé automatique par l'API TikTok n'est pas
// disponible) et confirmation de validation copiée de Whop (« Approve » avec « Do not ask again »,
// capture ref/whop-cr-Approve.png).
import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { money, num, videoEarning, windowEnd, type Campaign, type Video } from '@/lib/creators';
import { Field } from '@/components/creators/shared';

const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export function ViewsDialog({ video, campaign, onOpenChange, onSave }: {
  video: Video | null;
  campaign: Campaign;
  onOpenChange: (v: boolean) => void;
  onSave: (views: number, capturedAt: string) => Promise<string | null>;
}) {
  const [text, setText] = useState('');
  const [when, setWhen] = useState(localNow());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (video) { setText(''); setWhen(localNow()); setErr(''); setBusy(false); } }, [video]);
  if (!video) return null;
  const views = Math.round(Number(text.replace(/\s/g, '').replace(/ /g, '')) || 0);
  const end = windowEnd(video, campaign);
  const late = new Date(when).getTime() > end.getTime();

  return (
    <Dialog open={!!video} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Saisir les vues</DialogTitle>
          <DialogDescription>
            Recopie le nombre de vues affiché sous la vidéo dans TikTok. Chaque relevé est gardé, daté, et trace la courbe.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Vues">
            <Input inputMode="numeric" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={num(video.views || 0)} />
          </Field>
          <Field label="Relevées le">
            <Input type="datetime-local" value={when} max={localNow()} onChange={(e) => setWhen(e.target.value)} />
          </Field>
        </div>
        {views > 0 && (
          <p className="text-[13px] text-muted-foreground">
            Gain correspondant : <span className="text-foreground font-medium">{money(videoEarning(views, campaign), campaign.currency)}</span>
            {views < campaign.min_views && <> (sous le seuil de {num(campaign.min_views)} vues)</>}
          </p>
        )}
        {late && <p className="text-[12px] text-amber-600">Ce relevé est postérieur à la fenêtre de gains ({campaign.view_window_days} jours) : il ira dans la courbe sans changer les vues payées.</p>}
        {err && <p className="text-[13px] text-rose-600">{err}</p>}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Annuler</Button>
          <Button
            disabled={busy || !(views >= 0) || text.trim() === ''}
            onClick={async () => {
              setBusy(true); setErr('');
              const e = await onSave(views, new Date(when).toISOString());
              setBusy(false);
              if (e) setErr(e); else onOpenChange(false);
            }}
          >
            Enregistrer le relevé
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SKIP_KEY = 'appolyn.creators.skipApproveConfirm';

export function shouldConfirmApprove(): boolean {
  try { return localStorage.getItem(SKIP_KEY) !== '1'; } catch { return true; }
}

export function ApproveDialog({ video, memberName, onOpenChange, onConfirm }: {
  video: Video | null;
  memberName: string;
  onOpenChange: (v: boolean) => void;
  onConfirm: () => Promise<void>;
}) {
  const [skip, setSkip] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (video) { setSkip(false); setBusy(false); } }, [video]);
  return (
    <Dialog open={!!video} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Valider la vidéo de {memberName} ?</DialogTitle>
          <DialogDescription>
            Ses vues deviennent payables selon les règles de la campagne, dans la limite du budget. Tu pourras encore la refuser si tu découvres un problème.
          </DialogDescription>
        </DialogHeader>
        <label className="flex items-center gap-2 text-[13px] cursor-pointer">
          <Checkbox checked={skip} onCheckedChange={(v) => setSkip(v === true)} />
          Ne plus me demander
        </label>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Annuler</Button>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              if (skip) { try { localStorage.setItem(SKIP_KEY, '1'); } catch { /* ignore */ } }
              await onConfirm();
              setBusy(false);
              onOpenChange(false);
            }}
          >
            <Check className="h-4 w-4 mr-1.5" />Valider
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
