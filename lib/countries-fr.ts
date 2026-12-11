// Pays en clair (français) et drapeaux, pour les vitrines App Store.
// App Store Connect renvoie le pays d'un avis en code à 3 lettres (« FRA ») :
// on le convertit en code à 2 lettres pour afficher « 🇫🇷 France ».

const ISO3_TO_ISO2: Record<string, string> = {
  ARE: 'ae', ATG: 'ag', AIA: 'ai', ALB: 'al', ARM: 'am', AGO: 'ao', ARG: 'ar', AUT: 'at', AUS: 'au', AZE: 'az',
  BIH: 'ba', BRB: 'bb', BGD: 'bd', BEL: 'be', BFA: 'bf', BGR: 'bg', BHR: 'bh', BEN: 'bj', BMU: 'bm', BRN: 'bn',
  BOL: 'bo', BRA: 'br', BHS: 'bs', BTN: 'bt', BWA: 'bw', BLR: 'by', BLZ: 'bz', CAN: 'ca', COD: 'cd', COG: 'cg',
  CHE: 'ch', CIV: 'ci', CHL: 'cl', CMR: 'cm', CHN: 'cn', COL: 'co', CRI: 'cr', CPV: 'cv', CYP: 'cy', CZE: 'cz',
  DEU: 'de', DNK: 'dk', DMA: 'dm', DOM: 'do', DZA: 'dz', ECU: 'ec', EST: 'ee', EGY: 'eg', ESP: 'es', FIN: 'fi',
  FJI: 'fj', FSM: 'fm', FRA: 'fr', GAB: 'ga', GBR: 'gb', GRD: 'gd', GEO: 'ge', GHA: 'gh', GMB: 'gm', GRC: 'gr',
  GTM: 'gt', GNB: 'gw', GUY: 'gy', HKG: 'hk', HND: 'hn', HRV: 'hr', HUN: 'hu', IDN: 'id', IRL: 'ie', ISR: 'il',
  IND: 'in', IRQ: 'iq', ISL: 'is', ITA: 'it', JAM: 'jm', JOR: 'jo', JPN: 'jp', KEN: 'ke', KGZ: 'kg', KHM: 'kh',
  KNA: 'kn', KOR: 'kr', KWT: 'kw', CYM: 'ky', KAZ: 'kz', LAO: 'la', LBN: 'lb', LCA: 'lc', LKA: 'lk', LBR: 'lr',
  LTU: 'lt', LUX: 'lu', LVA: 'lv', LBY: 'ly', MAR: 'ma', MDA: 'md', MNE: 'me', MDG: 'mg', MKD: 'mk', MLI: 'ml',
  MMR: 'mm', MNG: 'mn', MAC: 'mo', MRT: 'mr', MSR: 'ms', MLT: 'mt', MUS: 'mu', MDV: 'mv', MWI: 'mw', MEX: 'mx',
  MYS: 'my', MOZ: 'mz', NAM: 'na', NER: 'ne', NGA: 'ng', NIC: 'ni', NLD: 'nl', NOR: 'no', NPL: 'np', NRU: 'nr',
  NZL: 'nz', OMN: 'om', PAN: 'pa', PER: 'pe', PNG: 'pg', PHL: 'ph', PAK: 'pk', POL: 'pl', PRT: 'pt', PLW: 'pw',
  PRY: 'py', QAT: 'qa', ROU: 'ro', SRB: 'rs', RUS: 'ru', RWA: 'rw', SAU: 'sa', SLB: 'sb', SYC: 'sc', SWE: 'se',
  SGP: 'sg', SVN: 'si', SVK: 'sk', SLE: 'sl', SEN: 'sn', SUR: 'sr', STP: 'st', SLV: 'sv', SWZ: 'sz', TCA: 'tc',
  TCD: 'td', THA: 'th', TJK: 'tj', TKM: 'tm', TUN: 'tn', TON: 'to', TUR: 'tr', TTO: 'tt', TWN: 'tw', TZA: 'tz',
  UKR: 'ua', UGA: 'ug', USA: 'us', URY: 'uy', UZB: 'uz', VCT: 'vc', VEN: 've', VGB: 'vg', VNM: 'vn', VUT: 'vu',
  XKS: 'xk', XKX: 'xk', YEM: 'ye', ZAF: 'za', ZMB: 'zm', ZWE: 'zw',
};

// Code pays (2 ou 3 lettres, toute casse) → code à 2 lettres en minuscules.
export function toIso2(code: string): string {
  const c = (code ?? '').trim();
  if (/^[A-Za-z]{2}$/.test(c)) return c.toLowerCase();
  return ISO3_TO_ISO2[c.toUpperCase()] ?? c.toLowerCase();
}

let names: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  const cc = toIso2(code).toUpperCase();
  try {
    names ??= new Intl.DisplayNames(['fr'], { type: 'region' });
    return names.of(cc) ?? cc;
  } catch { return cc; }
}

export function flagEmoji(code: string): string {
  const cc = toIso2(code);
  return /^[a-z]{2}$/.test(cc) ? cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0))) : '🏳️';
}

// Vitrines les plus courantes, proposées en premier dans les sélecteurs de pays.
export const MAIN_STOREFRONTS = ['us', 'fr', 'gb', 'de', 'es', 'it', 'ca', 'ch', 'be', 'nl', 'br', 'mx', 'jp', 'kr', 'au', 'se'];
