import { countryName, getLang, locale, pick, t } from './i18n';

export interface Deadline {
  type: 'abstract' | 'paper' | 'late_breaking' | 'early_bird_registration' | 'registration';
  date: string;
  time: string | null;
  timezone: string | null;
  tz_unknown?: boolean;
  utc: string | null;
  label?: string | null;
  note?: string | null;
}
export interface Conf {
  id: string;
  series_id: string;
  discipline: string;
  parent: string | null;
  name: string;
  full_name_en?: string | null;
  full_name_zh?: string | null;
  full_name_ja?: string | null;
  url?: string | null;
  organizer?: string | null;
  sub?: string | null;
  tags: string[];
  tier?: number | null;
  rank?: Record<string, string> | null;
  year: number;
  start: string | null;
  end: string | null;
  city: string | null;
  country: string | null;
  country_name?: string | null;
  venue?: string | null;
  lat: number | null;
  lon: number | null;
  format: 'in_person' | 'hybrid' | 'virtual';
  deadlines: Deadline[];
  cme?: string | null;
  source?: string | null;
  checked?: string | null;
  confidence?: 'high' | 'medium';
  notes?: string | null;
}
export interface Names { zh?: string; en?: string; ja?: string }
export interface TabMeta {
  slug: string;
  names: Names;
  color: string;
  count: number;
  children: { slug: string; names: Names; count: number; tags: Record<string, Names> }[];
  tags: Record<string, Names>;
  ranks: string[];
}
export interface Meta { generated: string; count: number; tabs: TabMeta[] }

export const BASE = import.meta.env.BASE_URL;
export const api = (p: string) => `${BASE}api/v1/${p}`;

const cache = new Map<string, Promise<Conf[]>>();
export async function loadMeta(): Promise<Meta> {
  const r = await fetch(api('meta.json'));
  if (!r.ok) throw new Error('meta ' + r.status);
  return r.json();
}
export function loadTab(slug: string): Promise<Conf[]> {
  if (!cache.has(slug)) {
    cache.set(slug, fetch(api(`${slug}.json`)).then((r) => {
      if (!r.ok) throw new Error(slug + ' ' + r.status);
      return r.json();
    }).then((j) => j.conferences as Conf[]));
  }
  return cache.get(slug)!;
}

// ------------------------------------------------------------------ time helpers
export const DAY = 86400000;
export const now = () => Date.now();

export function confEndMs(c: Conf): number {
  const d = c.end || c.start;
  return d ? Date.parse(d + 'T23:59:59Z') : Date.parse(`${c.year}-12-31T23:59:59Z`);
}
export function confStartMs(c: Conf): number {
  return c.start ? Date.parse(c.start + 'T00:00:00Z') : Date.parse(`${c.year}-12-31T00:00:00Z`);
}
export function nextDeadline(c: Conf, at = now()): Deadline | null {
  let best: Deadline | null = null;
  for (const d of c.deadlines) {
    if (!d.utc) continue;
    const ms = Date.parse(d.utc);
    if (ms > at && (!best || ms < Date.parse(best.utc!))) best = d;
  }
  return best;
}
export function daysLeft(iso: string, at = now()) {
  return (Date.parse(iso) - at) / DAY;
}
export function isUrgent(c: Conf, at = now()) {
  const d = nextDeadline(c, at);
  return !!d && daysLeft(d.utc!, at) <= 14;
}

export function fmtCountdown(iso: string, at = now(), withSeconds = true): string {
  let s = Math.max(0, Math.floor((Date.parse(iso) - at) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d}${getLang() === 'en' ? 'd' : t('days').slice(0, 1)} ${p(h)}:${p(m)}${withSeconds ? ':' + p(s) : ''}`;
}

const dfCache = new Map<string, Intl.DateTimeFormat>();
function df(opts: Intl.DateTimeFormatOptions) {
  const k = locale() + JSON.stringify(opts);
  let f = dfCache.get(k);
  if (!f) { f = new Intl.DateTimeFormat(locale(), opts); dfCache.set(k, f); }
  return f;
}
export function fmtDate(iso: string | null, withYear = true): string {
  if (!iso) return 'TBD';
  return df({ year: withYear ? 'numeric' : undefined, month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T00:00:00Z'));
}
export function fmtRange(c: Conf): string {
  if (!c.start) return `${c.year} · TBD`;
  if (!c.end || c.end === c.start) return fmtDate(c.start);
  try {
    return df({ year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
      .formatRange(new Date(c.start + 'T00:00:00Z'), new Date(c.end + 'T00:00:00Z'));
  } catch {
    return `${fmtDate(c.start)} – ${fmtDate(c.end)}`;
  }
}
export function fmtLocal(iso: string): string {
  return df({ year: 'numeric', month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}
export function userTz(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

// ------------------------------------------------------------------ labels
export function fullName(c: Conf): string {
  const l = getLang();
  return (l === 'zh' && c.full_name_zh) || (l === 'ja' && (c.full_name_ja || c.full_name_en)) || c.full_name_en || c.full_name_zh || c.name;
}
export function placeLabel(c: Conf): string {
  if (c.format === 'virtual' && !c.city) return t('virtual');
  const city = c.city && c.city !== 'TBD' ? c.city : 'TBD';
  const cn = countryName(c.country, c.country_name);
  return cn ? `${city}, ${cn}` : city;
}
export function dlLabel(d: Deadline): string {
  return t(('dl_' + d.type) as Parameters<typeof t>[0]);
}
export function flagUrl(cc: string | null | undefined, kind: '1x1' | '4x3' = '1x1'): string {
  const c = (cc || '').toLowerCase();
  return c && /^[a-z]{2}$/.test(c) ? `${BASE}flags/${kind}/${c}.svg` : `${BASE}flags/${kind}/xx.svg`;
}
export function tagLabel(code: string, tags: Record<string, Names>): string {
  return tags[code] ? pick(tags[code]) : code;
}

// ------------------------------------------------------------------ search
function norm(s: string) {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
const hayCache = new WeakMap<Conf, string>();
function hay(c: Conf): string {
  let h = hayCache.get(c);
  if (!h) {
    h = norm([c.name, c.full_name_en, c.full_name_zh, c.full_name_ja, c.city, c.country, c.country_name,
      countryName(c.country), c.organizer, c.venue, c.sub, ...(c.tags || []), String(c.year)].filter(Boolean).join(' · '));
    hayCache.set(c, h);
  }
  return h;
}
/** Fuzzy score: every token must match as a substring or (for latin tokens ≥3) as a subsequence. 0 = no match. */
export function fuzzyScore(c: Conf, q: string): number {
  const toks = norm(q).split(/\s+/).filter(Boolean);
  if (!toks.length) return 1;
  const h = hay(c);
  const name = norm(c.name);
  let score = 0;
  for (const tk of toks) {
    const i = h.indexOf(tk);
    if (i >= 0) {
      score += 10 + (name.startsWith(tk) ? 15 : name.includes(tk) ? 8 : 0) + (i < 40 ? 2 : 0);
      continue;
    }
    if (tk.length >= 3 && /^[a-z0-9]+$/.test(tk)) {
      let j = 0, gaps = 0, last = -1;
      for (let k = 0; k < name.length && j < tk.length; k++) {
        if (name[k] === tk[j]) { if (last >= 0) gaps += k - last - 1; last = k; j++; }
      }
      if (j === tk.length && gaps < 12) { score += 5 - Math.min(4, gaps / 3); continue; }
    }
    return 0;
  }
  return score;
}

// ------------------------------------------------------------------ filtering
export interface Filters {
  sub: string; // child discipline slug or ''
  q: string;
  range: 'upcoming' | '3m' | '6m' | '12m' | 'all';
  formats: string[]; // empty = all
  country: string;
  openOnly: boolean;
  sort: 'deadline' | 'start';
  rankSys: 'ccf' | 'core' | 'thcpl';
  rankLevels: string[]; // empty = all
  tiers: string[];
}
export const defaultFilters = (): Filters => ({
  sub: '', q: '', range: 'upcoming', formats: [], country: '', openOnly: false, sort: 'deadline',
  rankSys: 'ccf', rankLevels: [], tiers: [],
});

export function applyFilters(list: Conf[], f: Filters, tab: string, at = now()): Conf[] {
  const horizon = { upcoming: Infinity, '3m': 92, '6m': 183, '12m': 366, all: Infinity }[f.range];
  const out: { c: Conf; s: number }[] = [];
  for (const c of list) {
    if (f.sub) {
      if (f.sub.startsWith('tag:')) {
        const code = f.sub.slice(4);
        if (c.sub !== code && !(c.tags || []).includes(code)) continue;
      } else if (c.discipline !== f.sub) continue;
    }
    if (f.range !== 'all' && confEndMs(c) < at) continue;
    if (horizon !== Infinity && confStartMs(c) - at > horizon * DAY) continue;
    if (f.formats.length && !f.formats.includes(c.format)) continue;
    if (f.country && c.country !== f.country) continue;
    if (f.openOnly && !nextDeadline(c, at)) continue;
    if (tab === 'cs' && f.rankLevels.length && c.rank && !f.rankLevels.includes(c.rank[f.rankSys])) continue;
    if (tab !== 'cs' && f.tiers.length && !f.tiers.includes(String(c.tier || 2))) continue;
    const s = f.q ? fuzzyScore(c, f.q) : 1;
    if (!s) continue;
    out.push({ c, s });
  }
  const key = (c: Conf) => {
    if (f.sort === 'start') return confStartMs(c);
    const d = nextDeadline(c, at);
    return d ? Date.parse(d.utc!) : 1e15 + confStartMs(c);
  };
  out.sort((a, b) => (f.q ? b.s - a.s : 0) || key(a.c) - key(b.c) || a.c.name.localeCompare(b.c.name));
  return out.map((x) => x.c);
}

export function countByCountry(list: Conf[]) {
  const m = new Map<string, { cc: string; n: number; lat: number; lon: number; k: number }>();
  for (const c of list) {
    if (!c.country) continue;
    let e = m.get(c.country);
    if (!e) { e = { cc: c.country, n: 0, lat: 0, lon: 0, k: 0 }; m.set(c.country, e); }
    e.n++;
    if (c.lat != null && c.lon != null) { e.lat += c.lat; e.lon += c.lon; e.k++; }
  }
  return [...m.values()].map((e) => ({ ...e, lat: e.k ? e.lat / e.k : 0, lon: e.k ? e.lon / e.k : 0 }))
    .sort((a, b) => b.n - a.n || a.cc.localeCompare(b.cc));
}
