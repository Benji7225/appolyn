// Audit public d'une fiche App Store (outil gratuit, anglais). Logique pure :
// elle ne travaille que sur les champs réellement renvoyés par l'API iTunes Lookup.
// Rien n'est deviné : un champ absent est signalé comme « non exposé », pas comme une erreur.

export type ItunesApp = {
  trackId?: number; trackName?: string; subtitle?: string; sellerName?: string; primaryGenreName?: string;
  description?: string; releaseNotes?: string; screenshotUrls?: string[]; ipadScreenshotUrls?: string[];
  artworkUrl512?: string; averageUserRating?: number; userRatingCount?: number;
  averageUserRatingForCurrentVersion?: number; userRatingCountForCurrentVersion?: number;
  currentVersionReleaseDate?: string; releaseDate?: string; version?: string;
  languageCodesISO2A?: string[]; price?: number; formattedPrice?: string; trackViewUrl?: string;
  contentAdvisoryRating?: string; supportedDevices?: string[];
};

export type AuditLevel = 'good' | 'warn' | 'bad' | 'info';
export type AuditItem = { area: string; level: AuditLevel; text: string };
export type ListingAudit = { score: number; items: AuditItem[] };

// Extrait l'identifiant numérique d'une URL App Store, d'un « id123… » ou d'un nombre seul.
export function parseAppId(input: string): string | null {
  const s = input.trim();
  const m = s.match(/\bid(\d{6,12})\b/i) ?? s.match(/^(\d{6,12})$/);
  return m ? m[1] : null;
}

// Pays de la vitrine (/fr/app/…) ; « us » par défaut.
export function parseCountry(input: string): string {
  const m = input.match(/apps\.apple\.com\/([a-z]{2})\//i);
  return m ? m[1].toLowerCase() : 'us';
}

const daysSince = (iso?: string, now = Date.now()) => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.floor((now - t) / 86400000) : null;
};

export function auditListing(a: ItunesApp, now = Date.now()): ListingAudit {
  const items: AuditItem[] = [];
  const add = (area: string, level: AuditLevel, text: string) => items.push({ area, level, text });

  // Nom
  const name = a.trackName ?? '';
  if (name.length > 30) add('Title', 'bad', `The title is ${name.length} characters. Apple's limit is 30, so this listing may show a different name in some places.`);
  else if (/[:\-–—|]/.test(name) && name.length >= 18) add('Title', 'good', `The title uses ${name.length}/30 characters and carries a descriptor after the brand name.`);
  else if (name.length < 18) add('Title', 'warn', `The title is only ${name.length}/30 characters. Title words weigh the most in App Store search: add a descriptive keyword after the name.`);
  else add('Title', 'good', `The title uses ${name.length}/30 characters.`);

  // Sous-titre
  if (a.subtitle === undefined) add('Subtitle', 'info', 'The public API did not return a subtitle for this app, so it cannot be checked here. Use the metadata checker to test yours.');
  else if (!a.subtitle.trim()) add('Subtitle', 'bad', 'No subtitle. It is indexed for search and shown under the name: 30 characters left unused.');
  else if (a.subtitle.length < 20) add('Subtitle', 'warn', `The subtitle uses ${a.subtitle.length}/30 characters. Fill it with keywords that are not in the title.`);
  else add('Subtitle', 'good', `The subtitle uses ${a.subtitle.length}/30 characters.`);

  // Captures
  const shots = a.screenshotUrls?.length ?? 0;
  const ipad = a.ipadScreenshotUrls?.length ?? 0;
  if (shots === 0) add('Screenshots', 'bad', 'No iPhone screenshots found.');
  else if (shots < 5) add('Screenshots', 'warn', `${shots} iPhone screenshot${shots > 1 ? 's' : ''}. Apple allows up to 10; the first ones are the ones shown in search results.`);
  else add('Screenshots', 'good', `${shots} iPhone screenshots (limit: 10).`);
  const iphoneOnly = (a.supportedDevices ?? []).some((d) => /iPad/i.test(d));
  if (iphoneOnly && ipad === 0) add('Screenshots', 'warn', 'The app runs on iPad but no iPad screenshots are listed.');

  // Description
  const desc = (a.description ?? '').trim();
  if (!desc) add('Description', 'bad', 'No description found.');
  else if (desc.length < 500) add('Description', 'warn', `The description is short (${desc.length} characters). It is not indexed on iOS, but it converts visitors: explain what the app does and why it is different.`);
  else add('Description', 'good', `The description has ${desc.length} characters. It is not indexed on iOS: write it for people, not for keywords.`);

  // Mises à jour
  const sinceUpdate = daysSince(a.currentVersionReleaseDate, now);
  if (sinceUpdate !== null) {
    if (sinceUpdate > 365) add('Updates', 'bad', `Last update ${sinceUpdate} days ago. A listing untouched for a year can look abandoned.`);
    else if (sinceUpdate > 180) add('Updates', 'warn', `Last update ${sinceUpdate} days ago.`);
    else add('Updates', 'good', `Last update ${sinceUpdate} days ago (version ${a.version ?? 'unknown'}).`);
  }
  if (a.releaseNotes !== undefined && a.releaseNotes.trim().length < 20) add('Updates', 'warn', 'The release notes are empty or very short. They are read by users deciding whether to update.');

  // Avis
  const count = a.userRatingCount ?? 0;
  const avg = a.averageUserRating;
  if (count === 0 || avg === undefined) add('Ratings', 'warn', 'No ratings yet. The star rating is shown in search results: ask for a review at a happy moment with requestReview.');
  else {
    if (avg < 4) add('Ratings', 'bad', `${avg.toFixed(1)}★ from ${count.toLocaleString('en-US')} ratings. The star rating is shown in search results: read the 1-3★ reviews and reply to them.`);
    else if (avg < 4.5) add('Ratings', 'warn', `${avg.toFixed(1)}★ from ${count.toLocaleString('en-US')} ratings. Good, but replying to critical reviews moves this.`);
    else add('Ratings', 'good', `${avg.toFixed(1)}★ from ${count.toLocaleString('en-US')} ratings.`);
    if (count < 50) add('Ratings', 'warn', 'Under 50 ratings: a single bad review swings the average. Prompt for reviews.');
  }

  // Langues
  const langs = a.languageCodesISO2A?.length ?? 0;
  if (langs > 0) {
    if (langs === 1) add('Localization', 'warn', 'The app lists a single language. Localizing the listing opens extra keyword space and new markets.');
    else add('Localization', 'good', `${langs} languages listed.`);
  }

  const weight = { good: 0, info: 0, warn: 1, bad: 2 } as const;
  const considered = items.filter((i) => i.level !== 'info');
  const penalty = considered.reduce((s, i) => s + weight[i.level], 0);
  const max = Math.max(1, considered.length) * 2;
  const score = Math.max(0, Math.round(100 - (penalty / max) * 100));
  return { score, items };
}
