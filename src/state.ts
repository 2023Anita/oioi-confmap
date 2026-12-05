import type { Conf, Filters } from './data';
import { BASE, defaultFilters } from './data';
import type { Lang } from './i18n';

export type View = 'map' | 'timeline' | 'saved' | 'calendar';
export interface Prefs {
  lang?: Lang;
  theme?: 'dark' | 'light';
  simple?: boolean; // user's explicit choice; undefined = auto
  projection?: 'globe' | 'mercator';
}

const PREFS = 'confmap:prefs';
const SAVED = 'confmap:saved';

export function loadPrefs(): Prefs {
  try { return JSON.parse(localStorage.getItem(PREFS) || '{}'); } catch { return {}; }
}
export function savePrefs(p: Prefs) {
  try { localStorage.setItem(PREFS, JSON.stringify(p)); } catch { /* private mode */ }
}

/** Saved conferences keep a snapshot so "My conferences" works across tabs and offline. */
export function loadSaved(): Record<string, Conf> {
  try { return JSON.parse(localStorage.getItem(SAVED) || '{}'); } catch { return {}; }
}
export function storeSaved(s: Record<string, Conf>) {
  try { localStorage.setItem(SAVED, JSON.stringify(s)); } catch { /* ignore */ }
}

export interface UrlState { tab: string; filters: Filters; view: View; conf: string }

/** Path: {BASE}{slug}/ where slug is a tab or a child discipline; query: v, c, q, cc, open, r */
export function readUrl(tabOf: (slug: string) => { tab: string; sub: string } | null): UrlState {
  const rest = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : location.pathname.replace(/^\//, '');
  const seg = rest.split('/').filter(Boolean)[0] || '';
  const p = new URLSearchParams(location.search);
  const f = defaultFilters();
  const hit = tabOf(p.get('d') || seg) || tabOf('medicine') || { tab: 'medicine', sub: '' };
  f.sub = p.get('sub') || hit.sub;
  f.q = p.get('q') || '';
  f.country = (p.get('cc') || '').toUpperCase();
  f.openOnly = p.get('open') === '1';
  const r = p.get('r');
  if (r && ['upcoming', '3m', '6m', '12m', 'all'].includes(r)) f.range = r as Filters['range'];
  const v = p.get('v') as View;
  return { tab: hit.tab, filters: f, view: ['map', 'timeline', 'saved', 'calendar'].includes(v) ? v : 'map', conf: p.get('c') || '' };
}

export function writeUrl(s: UrlState, replace = true) {
  const isTag = s.filters.sub.startsWith('tag:');
  const slug = s.filters.sub && !isTag ? s.filters.sub : s.tab;
  const p = new URLSearchParams();
  if (isTag) p.set('sub', s.filters.sub);
  if (s.view !== 'map') p.set('v', s.view);
  if (s.conf) p.set('c', s.conf);
  if (s.filters.q) p.set('q', s.filters.q);
  if (s.filters.country) p.set('cc', s.filters.country);
  if (s.filters.openOnly) p.set('open', '1');
  if (s.filters.range !== 'upcoming') p.set('r', s.filters.range);
  const lang = new URLSearchParams(location.search).get('lang');
  if (lang) p.set('lang', lang);
  const fx = new URLSearchParams(location.search).get('fx');
  if (fx) p.set('fx', fx);
  const qs = p.toString();
  const url = `${BASE}${slug}/${qs ? '?' + qs : ''}`;
  if (url !== location.pathname + location.search) {
    if (replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
  }
  return new URL(url, location.origin).href;
}
