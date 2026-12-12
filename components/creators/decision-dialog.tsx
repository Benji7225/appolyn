'use client';

// Refus motivé, copié de Whop (« Reject submission by east? », motif de 255 caractères avec
// compteur « 0 / 255 », case « Also ban this user for botting », boutons Cancel / Reject) et de
// Dub (« Reason for rejection », partagé au candidat). Capture : ref/whop-cr-Reject.png.
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

export function RejectDialog({
  open, onOpenChange, title, description, required, banLabel, onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  required?: boolean;
  banLabel?: string;
  onConfirm: (reason: string, ban: boolean) => Promise<void> | void;
}) {
  const [reason, setReason] = useState('');
  const [ban, setBan] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setReason(''); setBan(false); setBusy(false); } }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div>
          <Textarea
            value={reason}
            maxLength={255}
            rows={4}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explique en une phrase pourquoi tu refuses (le créateur la verra)"
            className="text-[13px]"
          />
          <p className="text-right text-[11px] text-muted-foreground mt-1 tabular-nums">{reason.length} / 255</p>
        </div>
        {banLabel && (
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <Checkbox checked={ban} onCheckedChange={(v) => setBan(v === true)} />
            {banLabel}
          </label>
        )}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Annuler</Button>
          <Button
            className="bg-rose-600 hover:bg-rose-600/90 text-white"
            disabled={busy || (required && !reason.trim())}
            onClick={async () => { setBusy(true); await onConfirm(reason.trim(), ban); setBusy(false); onOpenChange(false); }}
          >
            <X className="h-4 w-4 mr-1.5" />Refuser
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
