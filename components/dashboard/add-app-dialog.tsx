'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useDashboard } from '@/lib/app-context';
import { AddAppFlow, type FlowStart } from '@/components/apps/add-app-flow';
import type { App } from '@/lib/database.types';

// « Ajouter une app » : la fenêtre de création de projet de Superwall (« Where is your app
// today? », puis la mise en place dans la même fenêtre). Fermer avant l'ajout n'enregistre
// rien ; fermer après ouvre la nouvelle app (« After it's created, closing the dialog takes
// you to the new app », Superwall). Le parcours lui-même : components/apps/add-app-flow.tsx.

export function AddAppDialog({ onCreated, open: openProp, onOpenChange, start = 'where', trigger, triggerLabel = 'Ajouter une app' }: {
  onCreated?: () => void;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  start?: FlowStart;
  trigger?: React.ReactNode | null;
  triggerLabel?: string;
}) {
  const router = useRouter();
  const { reloadApps, setSelectedAppId } = useDashboard();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const [round, setRound] = useState(0);
  const created = useRef<App | null>(null);

  const setOpen = (v: boolean) => {
    if (v) { created.current = null; setRound((n) => n + 1); }
    if (openProp === undefined) setOpenState(v);
    onOpenChange?.(v);
  };
  const openApp = (a: App) => {
    created.current = null;
    // Concurrents, mots-clés et site viennent d'être préparés : le guide de l'Accueil se relit.
    window.dispatchEvent(new Event('appolyn:setup-changed'));
    setSelectedAppId(a.id);
    setOpen(false);
    router.push('/app');
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && created.current) { openApp(created.current); return; } setOpen(v); }}>
      {trigger !== null && (
        <span onClick={() => setOpen(true)} className="contents">
          {trigger ?? (
            <Button size="sm" className="h-9 gap-1.5 text-sm">
              <Plus className="h-4 w-4" />
              {triggerLabel}
            </Button>
          )}
        </span>
      )}
      <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto scrollbar-macos">
        <DialogTitle className="sr-only">Ajouter une app</DialogTitle>
        <AddAppFlow
          key={round}
          start={start}
          variant="dialog"
          onCancel={() => setOpen(false)}
          onCreated={async (a) => { created.current = a; await reloadApps(); setSelectedAppId(a.id); onCreated?.(); }}
          onDone={openApp}
          onNoApp={() => { setOpen(false); router.push('/app/apps/creer'); }}
        />
      </DialogContent>
    </Dialog>
  );
}
