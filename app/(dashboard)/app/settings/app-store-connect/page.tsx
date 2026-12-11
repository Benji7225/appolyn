'use client';

import { ASC_PROXY_URL } from '@/lib/asc-proxy-url';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CircleCheck as CheckCircle2, CircleAlert, RefreshCw, Upload } from 'lucide-react';
import {
  checkKeyId,
  checkIssuerId,
  checkVendorNumber,
  checkPrivateKey,
  keyIdFromFileName,
  diagnoseValidation,
  type Diagnosis,
} from '@/lib/asc-credentials';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type ASCCreds = {
  key_id: string;
  issuer_id: string;
  private_key: string;
  vendor_number: string;
};

export default function AppStoreConnectSettings() {
  const router = useRouter();
  const [creds, setCreds] = useState<ASCCreds>({ key_id: '', issuer_id: '', private_key: '', vendor_number: '' });
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<'valid' | 'invalid' | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);

  useEffect(() => {
    loadCreds();
  }, []);

  // 1re synchro AUTO après validation (onboarding zéro-friction, cadrage Benji) : dès que la clé
  // est validée, on emmène l'utilisateur sur son dashboard, qui déclenche le chargement de ses
  // vraies données. Plus besoin de cliquer « Voir mes données » (le lien reste dispo pour aller
  // tout de suite). Le timer est nettoyé si l'utilisateur quitte la page entre-temps.
  useEffect(() => {
    if (validationResult !== 'valid' || diagnosis?.tone !== 'ok') return;
    const t = setTimeout(() => router.push('/app'), 2500);
    return () => clearTimeout(t);
  }, [validationResult, diagnosis, router]);

  // Never reads the private key: it is encrypted server-side and the column is
  // not readable by the browser. A stored row means a key is on file.
  const loadCreds = async () => {
    const { data } = await supabase.from('asc_credentials').select('key_id,issuer_id,vendor_number').maybeSingle();
    if (data) {
      setCreds({
        key_id: (data as ASCCreds).key_id ?? '',
        issuer_id: (data as ASCCreds).issuer_id ?? '',
        private_key: '',
        vendor_number: (data as ASCCreds).vendor_number ?? '',
      });
      setHasStoredKey(true);
    }
  };

  // Saves through the edge function, which encrypts the .p8 before storing it.
  // The browser never writes the key to the database directly. An empty
  // private_key means "keep the existing stored key".
  const handleSaveCreds = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setValidationResult(null);
    setDiagnosis(null);

    const firstProblem = [checkKeyId(creds.key_id), checkIssuerId(creds.issuer_id), checkVendorNumber(creds.vendor_number)].find((c) => !c.ok);
    if (firstProblem) {
      setError(firstProblem.message ?? 'Remplis le Key ID et l’Issuer ID.');
      setSaving(false);
      return;
    }
    if (creds.private_key.trim() && !checkPrivateKey(creds.private_key).ok) {
      setError(checkPrivateKey(creds.private_key).message ?? 'Clé privée invalide.');
      setSaving(false);
      return;
    }

    if (!creds.private_key.trim() && !hasStoredKey) {
      setError('Importe ton fichier de clé privée .p8.');
      setSaving(false);
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch(`${ASC_PROXY_URL}?action=save-credentials`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          key_id: creds.key_id.trim(),
          issuer_id: creds.issuer_id.trim(),
          private_key: creds.private_key.trim(),
          vendor_number: creds.vendor_number.trim(),
        }),
      });
      const json = await r.json() as { success?: boolean; error?: string };
      if (json.error) {
        setError(json.error);
      } else {
        setHasStoredKey(true);
        setCreds((p) => ({ ...p, private_key: '' })); // drop the key from memory
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
        // Tout automatique (principe Benji, zéro friction) : on teste la connexion
        // juste après la sauvegarde, sans 2e clic. validate-credentials lit la clé
        // chiffrée qu'on vient de stocker ; si elle est valide, l'effet plus haut
        // emmène tout seul l'utilisateur sur son dashboard pour charger ses données.
        void handleValidate();
      }
    } catch {
      setError('Erreur réseau. Réessaie.');
    }
    setSaving(false);
  };

  const handleValidate = async () => {
    setValidating(true);
    setValidationResult(null);
    setDiagnosis(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch(
        `${ASC_PROXY_URL}?action=validate-credentials`,
        { headers: { Authorization: `Bearer ${session?.access_token}`, 'apikey': SUPABASE_ANON_KEY } }
      );
      const json = await r.json() as { valid?: boolean; status?: number; appCount?: number };
      setValidationResult(json.valid ? 'valid' : 'invalid');
      setDiagnosis(diagnoseValidation({ valid: !!json.valid, status: json.status ?? r.status, appCount: json.appCount }));
    } catch {
      setValidationResult('invalid');
      setDiagnosis(diagnoseValidation(null));
    }
    setValidating(false);
  };

  return (
    <div className="bg-card border border-border/40 rounded-xl p-6">
      <div className="flex items-start justify-between mb-1">
        <h2 className="text-sm font-medium">Clé API App Store Connect</h2>
        {validationResult === 'valid' && (
          <span className="flex items-center gap-1 text-xs text-emerald-500">
            <CheckCircle2 className="h-3.5 w-3.5" /> Connecté
          </span>
        )}
        {validationResult === null && hasStoredKey && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5" /> Clé enregistrée (pas encore testée)
          </span>
        )}
        {validationResult === 'invalid' && (
          <span className="flex items-center gap-1 text-xs text-red-500">
            <CircleAlert className="h-3.5 w-3.5" /> Identifiants invalides
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
        Appolyn lit tes chiffres et publie ta fiche à ta place grâce à une clé API Apple. Ça prend 3 minutes et tu peux la révoquer quand tu veux.
      </p>
      <details open={!hasStoredKey} className="group mb-5 rounded-lg border border-border/40 bg-muted/20 px-4 py-3">
        <summary className="cursor-pointer text-xs font-medium list-none [&::-webkit-details-marker]:hidden">Pas à pas : où trouver ces 3 éléments</summary>
        <ol className="mt-3 space-y-2 text-xs text-muted-foreground leading-relaxed list-decimal pl-4">
          <li>
            Ouvre{' '}
            <a href="https://appstoreconnect.apple.com/access/integrations/api" target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground transition-colors">
              App Store Connect → Utilisateurs et accès → Intégrations
            </a>
            . Seuls le titulaire du compte et les Admins voient cet onglet.
          </li>
          <li>Clique sur « Générer une clé API » (ou « + »), choisis une <strong>clé d&apos;équipe</strong> avec le rôle <strong>Admin</strong> ou <strong>App Manager</strong>. Une clé individuelle n&apos;a pas d&apos;Issuer ID.</li>
          <li>Télécharge le fichier <code className="font-mono">AuthKey_XXXXXXXXXX.p8</code> tout de suite : Apple ne le propose qu&apos;une seule fois. Si tu le perds, révoque la clé et crée-en une autre.</li>
          <li>Recopie le <strong>Key ID</strong> (dans la liste des clés) et l&apos;<strong>Issuer ID</strong> (en haut de la page). Importer le .p8 remplit le Key ID tout seul.</li>
        </ol>
      </details>
      <form onSubmit={handleSaveCreds} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="key-id">Key ID</Label>
          <Input
            id="key-id"
            placeholder="XXXXXXXXXX"
            value={creds.key_id}
            onChange={(e) => setCreds((p) => ({ ...p, key_id: e.target.value.trim() }))}
            required
            aria-invalid={!!creds.key_id && !checkKeyId(creds.key_id).ok}
            className="font-mono text-sm"
          />
          <FieldHint check={checkKeyId(creds.key_id)} />
          <p className="text-xs text-muted-foreground">Affiché à côté de ta clé, dans la liste des clés API (10 caractères).</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="issuer-id">Issuer ID</Label>
          <Input
            id="issuer-id"
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            value={creds.issuer_id}
            onChange={(e) => setCreds((p) => ({ ...p, issuer_id: e.target.value.trim() }))}
            required
            aria-invalid={!!creds.issuer_id && !checkIssuerId(creds.issuer_id).ok}
            className="font-mono text-sm"
          />
          <FieldHint check={checkIssuerId(creds.issuer_id)} />
          <p className="text-xs text-muted-foreground">En haut de la page Intégrations, au-dessus de la liste des clés (le même pour toutes tes clés).</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-number">Vendor Number <span className="text-muted-foreground font-normal">(optionnel)</span></Label>
          <Input
            id="vendor-number"
            placeholder="ex. 12345678"
            value={creds.vendor_number}
            onChange={(e) => setCreds((p) => ({ ...p, vendor_number: e.target.value.trim() }))}
            className="font-mono text-sm max-w-[220px]"
          />
          <FieldHint check={checkVendorNumber(creds.vendor_number)} />
          <p className="text-xs text-muted-foreground">
            Disponible dans App Store Connect → Ventes et tendances. Nécessaire pour afficher tes vrais téléchargements et revenus.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label>Clé privée (fichier .p8)</Label>
          <P8FileUpload
            currentKey={creds.private_key}
            alreadyStored={hasStoredKey}
            onChange={(key, fileName) => setCreds((p) => ({
              ...p,
              private_key: key,
              // AuthKey_<KeyID>.p8 : on pré-remplit le Key ID s'il est encore vide.
              key_id: p.key_id || (fileName ? keyIdFromFileName(fileName) ?? '' : ''),
            }))}
          />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving} size="sm">
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={validating || !creds.key_id}
            onClick={handleValidate}
          >
            {validating ? (
              <><RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Vérification...</>
            ) : (
              'Tester la connexion'
            )}
          </Button>
          {saved && (
            <span className="flex items-center gap-1.5 text-sm text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
              Enregistré
            </span>
          )}
        </div>
        {diagnosis && (
          <div className={`flex items-start gap-2 rounded-lg border px-3.5 py-3 text-sm ${
            diagnosis.tone === 'ok' ? 'border-emerald-500/30 bg-emerald-500/5'
              : diagnosis.tone === 'warning' ? 'border-amber-500/30 bg-amber-500/5'
              : 'border-red-500/30 bg-red-500/5'
          }`} role="status">
            {diagnosis.tone === 'ok'
              ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              : <CircleAlert className={`h-4 w-4 shrink-0 mt-0.5 ${diagnosis.tone === 'warning' ? 'text-amber-500' : 'text-red-500'}`} />}
            <div className="min-w-0">
              <p className="font-medium text-foreground">{diagnosis.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                {diagnosis.tone === 'ok' ? 'Chargement de tes données…' : diagnosis.detail}
              </p>
            </div>
            {diagnosis.tone === 'ok' && (
              <a href="/app" className="text-primary hover:underline font-medium ml-auto whitespace-nowrap">Voir maintenant →</a>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

function FieldHint({ check }: { check: { ok: boolean; message?: string } }) {
  if (check.ok || !check.message) return null;
  return <p className="text-xs text-amber-500">{check.message}</p>;
}

function P8FileUpload({ currentKey, alreadyStored, onChange }: { currentKey: string; alreadyStored: boolean; onChange: (key: string, fileName?: string) => void }) {
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  // "loaded" = a key is on file (either just picked, or already stored server-side)
  const loaded = !!currentKey || alreadyStored;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.p8') && !file.name.endsWith('.txt')) {
      setError('Sélectionne un fichier .p8.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = (ev.target?.result as string).trim();
      const check = checkPrivateKey(text);
      if (!check.ok) {
        setError(check.message ?? 'Ce fichier ne ressemble pas à une clé privée .p8 valide.');
        return;
      }
      onChange(text, file.name);
      setFileName(file.name);
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <label className="flex items-center gap-3 cursor-pointer group">
        <div className={`flex items-center gap-2.5 px-4 h-10 rounded-lg border text-sm transition-colors ${
          loaded
            ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-500'
            : 'border-border/60 bg-muted/30 text-muted-foreground hover:text-foreground hover:border-border'
        }`}>
          {loaded ? (
            <><CheckCircle2 className="h-4 w-4 shrink-0" />{fileName || (currentKey ? 'Clé chargée' : 'Clé enregistrée')}</>
          ) : (
            <><Upload className="h-4 w-4 shrink-0" />Importer le fichier .p8</>
          )}
        </div>
        <input
          type="file"
          accept=".p8,.txt"
          className="sr-only"
          onChange={handleFile}
        />
        {loaded && (
          <span className="text-xs text-muted-foreground">Cliquer pour remplacer</span>
        )}
      </label>
      {error && <p className="text-xs text-destructive mt-1.5">{error}</p>}
      <p className="text-xs text-muted-foreground mt-1.5">
        Ta clé privée est chiffrée avant stockage et jamais exposée dans le navigateur.
      </p>
    </div>
  );
}
