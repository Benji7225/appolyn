'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CopyButton({ text, label = 'Copier', size = 'sm', variant = 'outline' }: {
  text: string; label?: string; size?: 'sm' | 'default'; variant?: 'outline' | 'ghost' | 'default';
}) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch { /* presse-papiers refusé */ }
      }}
    >
      {done ? <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 mr-1.5" />}
      {done ? 'Copié' : label}
    </Button>
  );
}
