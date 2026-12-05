import './styles/main.css';
import type { Conf, Filters, Meta, TabMeta } from './data';
import { BASE, applyFilters, countByCountry, defaultFilters, dlLabel, flagUrl, fmtCountdown, fmtRange, loadMeta, loadTab, nextDeadline, placeLabel, tagLabel } from './data';
import { closeHolo, esc, isOpen, openHolo, openId } from './holo';
import type { Lang } from './i18n';
import { LANGS, countryName, detectLang, pick, setLang, t } from './i18n';
import { downloadIcs } from './ics';
import type { MapApi } from './map';
import { probe } from './perf';
import type { View } from './state';
import { loadPrefs, loadSaved, readUrl, savePrefs, storeSaved, writeUrl } from './state';
import { renderCalendar, renderSaved, renderTimeline } from './views';

declare const __REPO_URL__: string;
declare const __SITE_URL__: string;

const CHILD_COLORS: Record<string, string> = {
  anesthesiology: '#4FF5FF', 'critical-care': '#FF5C8A', pain: '#FFB547', 'medical-ai': '#B794FF',
  'general-medicine': '#5BF5A0', 'medicine-cn': '#FF6B6B', 'medicine-specialties': '#7CC8FF',
};
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const caps = probe();
const prefs = loadPrefs();
const S = {
  meta: null as Meta | null,
  tab: 'medicine',
  all: [] as Conf[],
  list: [] as Conf[],
  f: defaultFilters() as Filters,
  view: 'map' as View,
  conf: '',
  saved: loadSaved(),
  simple: prefs.simple ?? (caps.reducedMotion || caps.lowEnd),
  theme: (document.documentElement.dataset.theme as 'dark' | 'light') || 'dark',
  projection: prefs.projection || 'globe',
  map: null as MapApi | null,
  filtersOpen: false,
  drawer: false,
  listLimit: 120,
};
setLang(detectLang());

const tabMeta = (slug = S.tab): TabMeta | undefined => S.meta?.tabs.find((x) => x.slug === slug);
const tabOf = (slug: string) => {
  if (!S.meta || !slug) return null;
  for (const tb of S.meta.tabs) {
    if (tb.slug === slug) return { tab: tb.slug, sub: '' };
    if (tb.children.some((c) => c.slug === slug)) return { tab: tb.slug, sub: slug };
  }
  return null;
};
const colorOf = (c: Conf) => CHILD_COLORS[c.discipline] || tabMeta(c.parent || c.discipline)?.color || '#4FF5FF';
const tagText = (c: Conf) => {
  const tm = tabMeta(c.parent || c.discipline);
  const child = tm?.children.find((x) => x.slug === c.discipline);
  const parts: string[] = [];
  if (child) parts.push(pick(child.names));
  if (c.sub) parts.push(tagLabel(c.sub, { ...(tm?.tags || {}), ...(child?.tags || {}) }));
  if (c.rank) parts.push(['ccf', 'core', 'thcpl'].map((k) => (c.rank![k] && c.rank![k] !== 'N' ? `${k === 'thcpl' ? 'TH' : k.toUpperCase()}-${c.rank![k]}` : '')).filter(Boolean).join(' '));
  return parts.filter(Boolean).join(' · ');
};

// ================================================================== shell
function renderTop() {
  const views: View[] = ['map', 'timeline', 'saved', 'calendar'];
  const nav = views.map((v) => `<button type="button" role="tab" aria-selected="${S.view === v}" class="${S.view === v ? 'on' : ''}" data-view="${v}">${t(v)}${v === 'saved' && Object.keys(S.saved).length ? ` <span class="badge">${Object.keys(S.saved).length}</span>` : ''}</button>`).join('');
  $('views').innerHTML = nav;
  $('bottomnav').innerHTML = views.map((v) => `<button type="button" class="${S.view === v ? 'on' : ''}" data-view="${v}" aria-current="${S.view === v}">${ICONS[v]}<span>${t(v)}</span></button>`).join('')
    + `<button type="button" data-act="drawer" aria-expanded="${S.drawer}">${ICONS.list}<span>${t('list')}</span></button>`;
  $('tools').innerHTML = `
    <div class="switch" role="group" aria-label="${t('projection')}">
      <button type="button" data-proj="globe" class="${S.projection === 'globe' ? 'on' : ''}" aria-pressed="${S.projection === 'globe'}">${t('globe')}</button>
      <button type="button" data-proj="mercator" class="${S.projection === 'mercator' ? 'on' : ''}" aria-pressed="${S.projection === 'mercator'}">${t('flat')}</button>
    </div>
    <label class="sel" title="${t('language')}"><span class="sr">${t('language')}</span>
      <select id="lang">${LANGS.map((l) => `<option value="${l}" ${l === langNow() ? 'selected' : ''}>${{ zh: '中文', en: 'EN', ja: '日本語' }[l]}</option>`).join('')}</select></label>
    <button type="button" class="icon" id="theme" aria-label="${t('theme')}: ${S.theme === 'dark' ? t('theme_dark') : t('theme_light')}" title="${t('theme')}">${S.theme === 'dark' ? '☾' : '☀'}</button>
    <button type="button" class="icon fxbtn ${S.simple ? '' : 'on'}" id="simple" aria-pressed="${!S.simple}" title="${t('effects')} / ${t('simple')}">${S.simple ? '◇' : '◈'}<span class="sr">${t('effects')}</span></button>`;
}
const langNow = () => (document.documentElement.lang.startsWith('zh') ? 'zh' : document.documentElement.lang) as Lang;

const ICONS: Record<string, string> = {
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  timeline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M7 12h13M4 18h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  saved: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8"/></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="6" r="1.3" fill="currentColor"/><circle cx="4" cy="12" r="1.3" fill="currentColor"/><circle cx="4" cy="18" r="1.3" fill="currentColor"/></svg>',
};

function renderLeft() {
  const meta = S.meta!;
  const tm = tabMeta()!;
  const f = S.f;
  const chips = tm.children.length
    ? [{ v: '', label: t('all'), n: tm.count }, ...tm.children.map((c) => ({ v: c.slug, label: pick(c.names), n: c.count }))]
    : [{ v: '', label: t('all'), n: tm.count }, ...Object.entries(tm.tags || {}).map(([k, v]) => ({ v: 'tag:' + k, label: pick(v), n: -1 }))];
  const rankBlock = S.tab === 'cs'
    ? `<div class="frow"><span class="flabel">${t('rank')}</span>
        <div class="seg sm" role="group">${(['ccf', 'core', 'thcpl'] as const).map((k) => `<button type="button" data-ranksys="${k}" class="${f.rankSys === k ? 'on' : ''}">${k === 'thcpl' ? 'TH-CPL' : k.toUpperCase()}</button>`).join('')}</div>
        <div class="chips sm">${(f.rankSys === 'core' ? ['A*', 'A', 'B', 'C'] : f.rankSys === 'thcpl' ? ['A', 'B'] : ['A', 'B', 'C']).map((l) => `<button type="button" class="chip ${f.rankLevels.includes(l) ? 'on' : ''}" data-rank="${l}" aria-pressed="${f.rankLevels.includes(l)}">${l}</button>`).join('')}</div></div>`
    : `<div class="frow"><span class="flabel">${t('tier')}</span><div class="chips sm">${['1', '2'].map((l) => `<button type="button" class="chip ${f.tiers.includes(l) ? 'on' : ''}" data-tier="${l}" aria-pressed="${f.tiers.includes(l)}">${t(l === '1' ? 'tier1' : 'tier2')}</button>`).join('')}</div></div>`;
  const ccs = countByCountry(S.all).map((x) => x.cc).sort((a, b) => countryName(a).localeCompare(countryName(b)));
  $('left').innerHTML = `
    <div class="drawer-handle" data-act="drawer" aria-hidden="true"><span></span></div>
    <nav class="tabs" aria-label="Disciplines">${meta.tabs.map((x) => `<a href="${BASE}${x.slug}/" class="tab ${x.slug === S.tab ? 'on' : ''}" data-tab="${x.slug}" style="--c:${x.color}" aria-current="${x.slug === S.tab ? 'page' : 'false'}">${esc(pick(x.names))}</a>`).join('')}</nav>
    <div class="chips subs" role="group" aria-label="Sub-disciplines">${chips.map((c) => `<button type="button" class="chip ${f.sub === c.v ? 'on' : ''}" data-sub="${esc(c.v)}" aria-pressed="${f.sub === c.v}" title="${esc(c.label)}" style="--c:${CHILD_COLORS[c.v] || tm.color}">${c.v && CHILD_COLORS[c.v] ? '<i class="sw"></i>' : ''}${esc(c.label)}${c.n >= 0 ? ` <small>${c.n}</small>` : ''}</button>`).join('')}</div>
    <div class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <input id="q" type="search" placeholder="${t('search')}" aria-label="${t('search')}" value="${esc(f.q)}" autocomplete="off" spellcheck="false"><kbd>/</kbd></div>
    <details class="filters" ${S.filtersOpen ? 'open' : ''}><summary>${t('filters')}${activeFilterCount() ? ` <span class="badge">${activeFilterCount()}</span>` : ''}</summary>
      <div class="frow"><span class="flabel">${t('range')}</span><div class="seg sm wrap" role="group">${(['upcoming', '3m', '6m', '12m', 'all'] as const).map((r) => `<button type="button" data-range="${r}" class="${f.range === r ? 'on' : ''}" aria-pressed="${f.range === r}">${t(('r_' + r) as 'r_all')}</button>`).join('')}</div></div>
      <div class="frow"><span class="flabel">${t('format')}</span><div class="chips sm">${(['in_person', 'hybrid', 'virtual'] as const).map((x) => `<button type="button" class="chip ${f.formats.includes(x) ? 'on' : ''}" data-format="${x}" aria-pressed="${f.formats.includes(x)}">${t(x)}</button>`).join('')}</div></div>
      ${rankBlock}
      <div class="frow"><label class="flabel" for="cc">${t('country')}</label><select id="cc"><option value="">${t('any_country')}</option>${ccs.map((cc) => `<option value="${cc}" ${f.country === cc ? 'selected' : ''}>${esc(countryName(cc))}</option>`).join('')}</select></div>
      <div class="frow between"><label class="toggle"><input type="checkbox" id="open" ${f.openOnly ? 'checked' : ''}><span></span>${t('open_only')}</label>
        <div class="seg sm" role="group" aria-label="${t('sort')}"><button type="button" data-sort="deadline" class="${f.sort === 'deadline' ? 'on' : ''}">${t('by_deadline')}</button><button type="button" data-sort="start" class="${f.sort === 'start' ? 'on' : ''}">${t('by_start')}</button></div></div>
      ${activeFilterCount() ? `<button type="button" class="link" data-act="reset">${t('reset')}</button>` : ''}
    </details>
    <div class="count" aria-live="polite" id="count"></div>
    <ul class="list" id="list" tabindex="-1" aria-label="${t('conferences')}"></ul>`;
  renderList();
}
function activeFilterCount() {
  const f = S.f;
  return (f.range !== 'upcoming' ? 1 : 0) + f.formats.length + (f.country ? 1 : 0) + (f.openOnly ? 1 : 0) + f.rankLevels.length + f.tiers.length;
}

function rowHtml(c: Conf) {
  const d = nextDeadline(c);
  const urgent = d && (Date.parse(d.utc!) - Date.now()) / 864e5 <= 14;
  return `<li><button type="button" class="row ${c.id === S.conf ? 'on' : ''}" data-id="${esc(c.id)}" style="--c:${colorOf(c)}">
    <img src="${flagUrl(c.country)}" alt="${esc(countryName(c.country))}" width="22" height="22" loading="lazy" decoding="async">
    <span class="r-main"><b>${esc(c.name)} <span class="yr">${c.year}</span></b><small>${esc(placeLabel(c))} · ${esc(fmtRange(c))}</small></span>
    <span class="r-dl ${urgent ? 'urgent' : ''}">${d ? `<small>${esc(dlLabel(d))}</small><span class="mono" data-utc="${esc(d.utc)}">${esc(fmtCountdown(d.utc!))}</span>` : `<small class="muted">${c.deadlines.length ? t('closed') : t('no_deadline')}</small>`}</span>
  </button></li>`;
}
function renderList() {
  const ul = $('list');
  if (!ul) return;
  $('count').textContent = t('results', { n: S.list.length });
  if (!S.list.length) {
    ul.innerHTML = `<li class="empty">${t('no_results')}${activeFilterCount() || S.f.q ? ` <button type="button" class="link" data-act="reset">${t('reset')}</button>` : ''}</li>`;
    return;
  }
  const shown = S.list.slice(0, S.listLimit);
  ul.innerHTML = shown.map(rowHtml).join('') + (S.list.length > shown.length ? `<li><button type="button" class="more" data-act="more">${t('more', { n: S.list.length - shown.length })}</button></li>` : '');
}

function renderRight() {
  const rows = countByCountry(S.list).slice(0, 24);
  $('right').innerHTML = `<h2>${t('countries')}</h2>
    <ol class="lb">${rows.map((r) => `<li><button type="button" data-fly="${r.cc}" data-lat="${r.lat}" data-lon="${r.lon}" class="${S.f.country === r.cc ? 'on' : ''}">
      <img src="${flagUrl(r.cc, '4x3')}" alt="" width="24" height="18" loading="lazy"><span>${esc(countryName(r.cc))}</span><b>${r.n}</b></button></li>`).join('') || `<li class="muted">—</li>`}</ol>`;
}

function renderFooter() {
  const gen = S.meta?.generated ? new Date(S.meta.generated).toLocaleDateString() : '';
  const issue = `${__REPO_URL__}/issues/new?template=data-error.yml&title=${encodeURIComponent('[data] ')}`;
  $('footer').innerHTML = `<span>${t('data_sources')}: <a href="https://github.com/ccfddl/ccf-deadlines" target="_blank" rel="noopener">ccf-deadlines</a> (MIT) ·
    <a href="https://github.com/xzx34/conference-map" target="_blank" rel="noopener">Conference Map</a> (CC BY 4.0) ·
    <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> ·
    <a href="${BASE}api/v1/meta.json">API</a>${gen ? ` · ${t('updated')} ${esc(gen)}` : ''}</span>
    <span>${t('footer_note')} <a href="${issue}" target="_blank" rel="noopener">⚑ ${t('report')}</a> ·
    <a href="https://oioi-academy.com" target="_blank" rel="noopener">${t('academy')}</a> · <a href="${__REPO_URL__}" target="_blank" rel="noopener">GitHub</a></span>`;
}

// ================================================================== logic
function refresh(opts: { keepScroll?: boolean } = {}) {
  S.list = applyFilters(S.all, S.f, S.tab);
  const ul = $('list');
  const st = ul?.scrollTop || 0;
  renderList();
  if (opts.keepScroll && ul) ul.scrollTop = st;
  renderRight();
  if (S.map) {
    S.map.setConfs(S.list, colorOf);
    const m = new Map<string, number>();
    for (const r of countByCountry(S.list)) m.set(r.cc, r.n);
    S.map.setCountryCounts(m);
  }
  renderOther();
  sync();
}
function sync(push = false) {
  writeUrl({ tab: S.tab, filters: S.f, view: S.view, conf: S.conf }, !push);
}
function renderOther() {
  const el = $('view-other');
  const isMap = S.view === 'map';
  el.hidden = isMap;
  $('map').classList.toggle('dim', !isMap);
  document.body.dataset.mode = S.view;
  if (isMap) return;
  const ctx = {
    open: (c: Conf) => select(c.id, c),
    colorOf, saved: S.saved,
    removeSaved: (id: string) => { delete S.saved[id]; storeSaved(S.saved); renderTop(); },
    downloadSaved: () => downloadIcs(Object.values(S.saved), 'oioi-confmap-saved.ics', 'OiOi ConfMap · Saved'),
    feeds: [{ slug: S.tab, name: pick(tabMeta()!.names) }, ...tabMeta()!.children.map((c) => ({ slug: c.slug, name: pick(c.names) })), { slug: 'all', name: t('all') }],
  };
  if (S.view === 'timeline') renderTimeline(el, S.list, ctx);
  else if (S.view === 'calendar') renderCalendar(el, S.list, ctx);
  else renderSaved(el, ctx);
}

async function setTab(slug: string, sub = '') {
  S.tab = slug;
  S.f = { ...defaultFilters(), sub, sort: S.f.sort };
  S.listLimit = 120;
  closeHolo(true);
  S.conf = '';
  $('count') && ($('count').textContent = t('loading'));
  try {
    S.all = await loadTab(slug);
  } catch {
    S.all = [];
  }
  renderLeft();
  refresh();
  updateTitle();
}
function updateTitle() {
  const tm = tabMeta();
  const child = tm?.children.find((c) => c.slug === S.f.sub);
  const name = pick(child?.names || tm?.names);
  document.title = `${name} · OiOi ConfMap ${langNow() === 'zh' ? '学术会议全息地图' : langNow() === 'ja' ? '学会ホログラムマップ' : 'Conference Hologram Map'}`;
}

function findConf(id: string): Conf | undefined {
  return S.all.find((c) => c.id === id) || S.saved[id];
}
async function select(id: string, c0?: Conf) {
  const c = c0 || findConf(id);
  if (!c) return;
  S.conf = c.id;
  document.querySelectorAll('.row.on').forEach((r) => r.classList.remove('on'));
  document.querySelector(`.row[data-id="${CSS.escape(c.id)}"]`)?.classList.add('on');
  sync(true);
  const mobile = window.innerWidth < 720;
  if (mobile) setDrawer(false);
  const ctx = {
    map: S.view === 'map' && S.map ? S.map : null,
    simple: S.simple, color: colorOf(c), tagText,
    isSaved: (x: string) => !!S.saved[x],
    toggleSave: (x: Conf) => {
      if (S.saved[x.id]) delete S.saved[x.id]; else S.saved[x.id] = x;
      storeSaved(S.saved);
      renderTop();
      return !!S.saved[x.id];
    },
    addToCalendar: (x: Conf) => downloadIcs([x], `${x.id}.ics`, `${x.name} ${x.year}`),
    share: async (x: Conf) => {
      const url = writeUrl({ tab: S.tab, filters: S.f, view: S.view, conf: x.id });
      const title = `${x.name} ${x.year} · OiOi ConfMap`;
      try {
        if (navigator.share && mobile) { await navigator.share({ title, url }); return; }
        await navigator.clipboard.writeText(url);
        toast(t('copied'));
      } catch { toast(url); }
    },
    onClose: () => { S.conf = ''; document.querySelectorAll('.row.on').forEach((r) => r.classList.remove('on')); sync(); },
  };
  if (ctx.map && c.lat != null) {
    const H = $('main').clientHeight;
    await ctx.map.flyToConf(c, { offsetY: mobile ? -H * 0.36 : H * 0.32, simple: S.simple });
    if (S.conf !== c.id) return;
  }
  openHolo(c, ctx);
}

function toast(msg: string) {
  const el = document.createElement('div');
  el.className = 'toast glass';
  el.setAttribute('role', 'status');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 1800);
  setTimeout(() => el.remove(), 2300);
}

function showStack(ids: string[], lon: number, lat: number) {
  document.querySelector('.stack')?.remove();
  const confs = ids.map(findConf).filter(Boolean) as Conf[];
  const p = S.map!.project(lon, lat);
  const el = document.createElement('div');
  el.className = 'stack glass';
  el.setAttribute('role', 'dialog');
  el.style.left = `${Math.min(p.x + 18, $('main').clientWidth - 300)}px`;
  el.style.top = `${Math.max(8, Math.min(p.y - 20, $('main').clientHeight - 280))}px`;
  el.innerHTML = `<h3><img src="${flagUrl(confs[0]?.country)}" alt="" width="18" height="18">${esc(confs[0]?.city || '')} · ${t('in_city', { n: confs.length })}</h3>
    <ul>${confs.map((c) => `<li><button type="button" data-id="${esc(c.id)}" style="--c:${colorOf(c)}"><b>${esc(c.name)} ${c.year}</b><small>${esc(fmtRange(c))}</small></button></li>`).join('')}</ul>`;
  $('main').appendChild(el);
  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
    if (b) { el.remove(); select(b.dataset.id!); }
  });
  const off = () => { el.remove(); S.map?.map.off('movestart', off); };
  S.map!.map.on('movestart', off);
  el.querySelector('button')?.focus();
}

function setDrawer(open: boolean) {
  S.drawer = open;
  document.body.classList.toggle('drawer-open', open);
  $('bottomnav').querySelector('[data-act="drawer"]')?.setAttribute('aria-expanded', String(open));
}

function applySimple() {
  document.body.classList.toggle('simple', S.simple);
}

// ================================================================== events
function bind() {
  document.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    const v = el.closest<HTMLElement>('[data-view]');
    if (v) {
      S.view = v.dataset.view as View;
      closeHolo(true);
      S.conf = '';
      renderTop();
      renderOther();
      sync(true);
      if (S.view === 'map') requestAnimationFrame(() => S.map?.resize());
      if (window.innerWidth < 720) setDrawer(false);
      return;
    }
    const tabA = el.closest<HTMLAnchorElement>('[data-tab]');
    if (tabA) { e.preventDefault(); if (tabA.dataset.tab !== S.tab || S.f.sub) setTab(tabA.dataset.tab!).then(() => sync(true)); return; }
    const sub = el.closest<HTMLElement>('[data-sub]');
    if (sub) { S.f.sub = sub.dataset.sub || ''; S.listLimit = 120; renderLeft(); refresh(); updateTitle(); return; }
    const row = el.closest<HTMLElement>('.row[data-id]');
    if (row) { select(row.dataset.id!); return; }
    const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'more') { S.listLimit += 200; renderList(); return; }
    if (act === 'reset') { S.f = { ...defaultFilters(), sub: S.f.sub }; renderLeft(); refresh(); return; }
    if (act === 'drawer') { setDrawer(!S.drawer); return; }
    const range = el.closest<HTMLElement>('[data-range]');
    if (range) { S.f.range = range.dataset.range as Filters['range']; renderLeft(); refresh(); return; }
    const fm = el.closest<HTMLElement>('[data-format]');
    if (fm) { toggleIn(S.f.formats, fm.dataset.format!); renderLeft(); refresh(); return; }
    const rk = el.closest<HTMLElement>('[data-rank]');
    if (rk) { toggleIn(S.f.rankLevels, rk.dataset.rank!); renderLeft(); refresh(); return; }
    const rs = el.closest<HTMLElement>('[data-ranksys]');
    if (rs) { S.f.rankSys = rs.dataset.ranksys as Filters['rankSys']; S.f.rankLevels = []; renderLeft(); refresh(); return; }
    const ti = el.closest<HTMLElement>('[data-tier]');
    if (ti) { toggleIn(S.f.tiers, ti.dataset.tier!); renderLeft(); refresh(); return; }
    const so = el.closest<HTMLElement>('[data-sort]');
    if (so) { S.f.sort = so.dataset.sort as Filters['sort']; renderLeft(); refresh(); return; }
    const fly = el.closest<HTMLElement>('[data-fly]');
    if (fly) {
      if (S.view !== 'map') { S.view = 'map'; renderTop(); renderOther(); }
      closeHolo(true);
      S.map?.flyTo(Number(fly.dataset.lon), Number(fly.dataset.lat), 3.4);
      return;
    }
    const pj = el.closest<HTMLElement>('[data-proj]');
    if (pj) {
      S.projection = pj.dataset.proj as 'globe' | 'mercator';
      prefs.projection = S.projection; savePrefs(prefs);
      S.map?.setProjection(S.projection);
      renderTop();
      return;
    }
    if (el.closest('#theme')) {
      S.theme = S.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = S.theme;
      prefs.theme = S.theme; savePrefs(prefs);
      S.map?.setTheme(S.theme);
      renderTop();
      return;
    }
    if (el.closest('#simple')) {
      S.simple = !S.simple;
      prefs.simple = S.simple; savePrefs(prefs);
      applySimple();
      renderTop();
      return;
    }
    if (!el.closest('.stack')) document.querySelector('.stack')?.remove();
  });
  document.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id === 'q') {
      S.f.q = el.value;
      clearTimeout((bind as unknown as { qt: number }).qt);
      (bind as unknown as { qt: number }).qt = window.setTimeout(() => refresh(), 120);
    }
  });
  document.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement | HTMLSelectElement;
    if (el.id === 'cc') { S.f.country = el.value; renderLeft(); refresh(); }
    if (el.id === 'open') { S.f.openOnly = (el as HTMLInputElement).checked; renderLeft(); refresh(); }
    if (el.id === 'lang') {
      const l = el.value as Lang;
      setLang(l); prefs.lang = l; savePrefs(prefs);
      const u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(null, '', u);
      const open = openId();
      closeHolo(true);
      renderAll();
      if (open) select(open);
    }
  });
  document.addEventListener('toggle', (e) => {
    if ((e.target as HTMLElement).classList?.contains('filters')) S.filtersOpen = (e.target as HTMLDetailsElement).open;
  }, true);
  document.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement).tagName;
    if (e.key === 'Escape') {
      if (document.querySelector('.stack')) { document.querySelector('.stack')!.remove(); return; }
      if (isOpen()) { closeHolo(); return; }
      if (S.drawer) setDrawer(false);
    }
    if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
      e.preventDefault();
      if (window.innerWidth < 720) setDrawer(true);
      ($('q') as HTMLInputElement)?.focus();
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (e.target as HTMLElement).classList.contains('row')) {
      e.preventDefault();
      const rows = [...document.querySelectorAll<HTMLElement>('.list .row')];
      const i = rows.indexOf(e.target as HTMLElement);
      rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    }
  });
  window.addEventListener('popstate', () => {
    const u = readUrl(tabOf);
    if (u.tab !== S.tab) setTab(u.tab, u.filters.sub);
    else { S.f = u.filters; renderLeft(); refresh(); }
    S.view = u.view;
    renderTop(); renderOther();
    if (u.conf && u.conf !== openId()) select(u.conf); else if (!u.conf) closeHolo(true);
  });
  // tick visible countdowns
  setInterval(() => {
    if (document.hidden) return;
    document.querySelectorAll<HTMLElement>('#list .mono[data-utc]').forEach((m) => { m.textContent = fmtCountdown(m.dataset.utc!); });
  }, 1000);
}
function toggleIn(a: string[], v: string) {
  const i = a.indexOf(v);
  if (i >= 0) a.splice(i, 1); else a.push(v);
}

function renderAll() {
  renderTop();
  renderLeft();
  renderFooter();
  refresh();
  updateTitle();
}

// ================================================================== boot
async function boot() {
  document.documentElement.classList.add('js');
  applySimple();
  bind();
  renderTop();
  try {
    S.meta = await loadMeta();
  } catch {
    $('left').innerHTML = `<p class="empty">${t('offline')}</p>`;
    return;
  }
  const u = readUrl(tabOf);
  S.tab = u.tab;
  S.view = u.view;
  try { S.all = await loadTab(S.tab); } catch { S.all = []; }
  S.f = u.filters;
  S.conf = u.conf;
  renderAll();
  if (!navigator.onLine) toast(t('offline'));

  if (!caps.webgl) {
    $('map').innerHTML = `<p class="nowebgl">${t('webgl_off')}</p>`;
    document.body.classList.add('nomap');
  } else {
    const start = async () => {
      const { createMap } = await import('./map');
      S.map = await createMap($('map'), { theme: S.theme, projection: S.projection, simple: S.simple }, {
        onSelect: (id) => select(id),
        onStack: (ids, lon, lat) => showStack(ids, lon, lat),
        onCountry: (cc) => {
          const r = countByCountry(S.list).find((x) => x.cc === cc);
          if (r) S.map?.flyTo(r.lon, r.lat, Math.max(S.map.map.getZoom(), 3));
        },
      });
      document.body.classList.add('map-ready');
      refresh({ keepScroll: true });
      if (!S.simple && !caps.lowEnd) S.map.upgradeBorders();
      if (u.conf) select(u.conf);
      if (!S.simple && !u.conf) idleSpin();
    };
    // Let the list paint first: start WebGL after the load event, when the main thread is idle.
    // A slow image or font must never hold the map back: start on load, idle, or after 1.5 s, whichever is first.
    let started = false;
    const go = () => { if (!started) { started = true; void start(); } };
    const later = () => {
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback;
      if (ric) ric(go, { timeout: 1200 }); else setTimeout(go, 200);
    };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
    setTimeout(go, 1500);
  }
  if (u.conf && !caps.webgl) select(u.conf);

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).catch(() => {});
  }
}

/** Slow globe spin until the user interacts (globe mode, effects on). */
function idleSpin() {
  const m = S.map!.map;
  let stop = false;
  const halt = () => { stop = true; };
  for (const ev of ['mousedown', 'touchstart', 'wheel', 'dragstart'] as const) m.once(ev, halt);
  document.addEventListener('click', halt, { once: true });
  const step = () => {
    if (stop || S.simple || S.projection !== 'globe' || isOpen() || m.getZoom() > 2.2) return;
    const c = m.getCenter();
    m.easeTo({ center: [c.lng + 6, c.lat], duration: 1000, easing: (x) => x });
    m.once('moveend', step);
  };
  setTimeout(step, 2500);
}

void __SITE_URL__;
boot();
