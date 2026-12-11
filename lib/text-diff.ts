// Différence mot à mot entre deux textes (plus longue sous-séquence commune).
// Sert à l'avant/après des concurrents : supprimé en rouge barré, ajouté en vert.

export type DiffPart = { type: 'same' | 'add' | 'del'; text: string };

const tokenize = (s: string) => s.match(/\s+|[^\s]+/g) ?? [];

export function wordDiff(before: string, after: string, maxTokens = 2500): DiffPart[] {
  const a = tokenize(before), b = tokenize(after);
  // Texte trop long pour un calcul fin : on compare paragraphe par paragraphe.
  if (a.length * b.length > maxTokens * maxTokens) return paragraphDiff(before, after);
  const n = a.length, m = b.length;
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffPart[] = [];
  const push = (type: DiffPart['type'], text: string) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text; else out.push({ type, text });
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { push('same', a[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push('del', a[i]); i++; }
    else { push('add', b[j]); j++; }
  }
  while (i < n) push('del', a[i++]);
  while (j < m) push('add', b[j++]);
  return out;
}

function paragraphDiff(before: string, after: string): DiffPart[] {
  const a = before.split(/\n+/), b = after.split(/\n+/);
  const out: DiffPart[] = [];
  for (const p of a) out.push({ type: b.includes(p) ? 'same' : 'del', text: `${p}\n` });
  for (const p of b) if (!a.includes(p)) out.push({ type: 'add', text: `${p}\n` });
  return out;
}
