import type { Conf } from './data';
import { BASE, DAY, api, dlLabel, flagUrl, fmtCountdown, fmtRange, nextDeadline, placeLabel } from './data';
import { esc } from './holo';
import { locale, t } from './i18n';

export interface ViewCtx {
  open(c: Conf): void;
  colorOf(c: Conf): string;
  saved: Record<string, Conf>;
  removeSaved(id: string): void;
  downloadSaved(): void;
  feeds: { slug: string; name: string }[];
}

// ------------------------------------------------------------------ Timeline (Gantt, 12 months)
let tlStart = (() => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), 1); })();
const addMonths = (ms: number, n: number) => { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1); };
export function renderTimeline(el: HTMLElement, list: Conf[], ctx: ViewCtx) {
  const y0 = tlStart, y1 = addMonths(tlStart, 12), span = y1 - y0;
  const rows = list.filter((c) => {
    const s = c.start ? Date.parse(c.start) : NaN;
    const e = c.end ? Date.parse(c.end) : s;
    const inWin = !isNaN(s) && s < y1 && e + DAY >= y0;
    const dl = c.deadlines.some((d) => d.utc && Date.parse(d.utc) >= y0 && Date.parse(d.utc) < y1);
    return inWin || dl;
  }).sort((a, b) => (a.start || '9').localeCompare(b.start || '9'));
  const monthFmt = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' });
  const months = Array.from({ length: 12 }, (_, i) => {
    const m = addMonths(y0, i);
    const d = new Date(m);
    return { m: monthFmt.format(d), y: d.getUTCMonth() === 0 || i === 0 ? String(d.getUTCFullYear()) : '' };
  });
  const rangeFmt = new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'short', timeZone: 'UTC' });
  const pct = (ms: number) => Math.max(0, Math.min(100, ((ms - y0) / span) * 100));
  const today = Date.now();
  const showToday = today >= y0 && today < y1;
  el.innerHTML = `
    <div class="vhead"><h2>${t('timeline')}</h2>
      <div class="seg" role="group" aria-label="${t('year')}">
        <button type="button" data-y="-3" aria-label="${t('prev')}">‹</button><b>${esc(rangeFmt.format(new Date(y0)))} – ${esc(rangeFmt.format(new Date(addMonths(y0, 11))))}</b><button type="button" data-y="3" aria-label="${t('next')}">›</button>
      </div><button type="button" class="chip" data-y="0">${t('today')}</button><span class="muted">${t('results', { n: rows.length })}</span></div>
    <div class="gantt${showToday ? ' has-today' : ''}" role="table" aria-label="${t('timeline')}" style="--today:${pct(today)}%">
      <div class="g-row g-head" role="row"><div class="g-label" role="columnheader"></div><div class="g-track" role="columnheader">${months.map((m) => `<span>${esc(m.m)}${m.y ? `<small>${m.y}</small>` : ''}</span>`).join('')}</div></div>
      ${rows.length ? rows.map((c) => {
        const s = c.start ? Date.parse(c.start) : null;
        const e = c.end ? Date.parse(c.end) + DAY : s ? s + DAY : null;
        const bar = s != null && e != null && s < y1 && e > y0
          ? `<span class="g-bar" style="left:${pct(s)}%;width:${Math.max(0.6, pct(e) - pct(s))}%;--c:${ctx.colorOf(c)}"></span>` : '';
        const dls = c.deadlines.filter((d) => d.utc && Date.parse(d.utc) >= y0 && Date.parse(d.utc) < y1)
          .map((d) => `<i class="g-dl ${Date.parse(d.utc!) < today ? 'past' : ''}" style="left:${pct(Date.parse(d.utc!))}%" title="${esc(dlLabel(d))} ${esc(d.date)}"></i>`).join('');
        return `<button type="button" class="g-row" role="row" data-id="${esc(c.id)}" aria-label="${esc(c.name)} ${c.year} · ${esc(fmtRange(c))}">
          <span class="g-label" role="cell"><img src="${flagUrl(c.country)}" alt="" width="16" height="16" loading="lazy"><b>${esc(c.name)}</b><small>${esc(c.city || '')}</small></span>
          <span class="g-track" role="cell">${bar}${dls}</span></button>`;
      }).join('') : `<p class="empty">${t('no_results')}</p>`}
    </div>
    <p class="legend"><span class="g-bar demo"></span> ${t('dates')} &nbsp; <i class="g-dl demo"></i> ${t('deadlines')} &nbsp; <span class="g-todaydemo"></span> ${t('today')}</p>`;
  el.querySelectorAll<HTMLButtonElement>('[data-y]').forEach((b) => b.addEventListener('click', () => {
    const n = Number(b.dataset.y);
    tlStart = n === 0 ? (() => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), 1); })() : addMonths(tlStart, n);
    renderTimeline(el, list, ctx);
  }));
  bindOpen(el, list, ctx);
}

// ------------------------------------------------------------------ Calendar (month grid)
let calMonth = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })();
export function renderCalendar(el: HTMLElement, list: Conf[], ctx: ViewCtx) {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1);
  const startDow = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(y, m + 1, 0).getDate();
  const cells: { date: Date | null }[] = [];
  for (let i = 0; i < startDow; i++) cells.push({ date: null });
  for (let d = 1; d <= days; d++) cells.push({ date: new Date(y, m, d) });
  while (cells.length % 7) cells.push({ date: null });
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ev = new Map<string, { c: Conf; kind: 'conf' | 'dl'; label: string }[]>();
  const push = (k: string, v: { c: Conf; kind: 'conf' | 'dl'; label: string }) => { const a = ev.get(k) || []; a.push(v); ev.set(k, a); };
  const mStart = key(first), mEnd = key(new Date(y, m, days));
  for (const c of list) {
    if (c.start) {
      const end = c.end || c.start;
      if (end >= mStart && c.start <= mEnd) {
        for (let ms = Date.parse(c.start); ms <= Date.parse(end); ms += DAY) {
          const k = new Date(ms).toISOString().slice(0, 10);
          if (k >= mStart && k <= mEnd) push(k, { c, kind: 'conf', label: c.name });
        }
      }
    }
    for (const d of c.deadlines) {
      if (!d.utc) continue;
      const k = key(new Date(d.utc)); // user's local day
      if (k >= mStart && k <= mEnd) push(k, { c, kind: 'dl', label: `${c.name} · ${dlLabel(d)}` });
    }
  }
  const dows = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(new Date(2024, 0, 1 + i)));
  const title = new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'long' }).format(first);
  const todayK = key(new Date());
  el.innerHTML = `
    <div class="vhead"><h2>${t('calendar')}</h2>
      <div class="seg"><button type="button" data-m="-1" aria-label="${t('prev')}">‹</button><b>${esc(title)}</b><button type="button" data-m="1" aria-label="${t('next')}">›</button></div>
      <button type="button" class="chip" data-m="0">${t('today')}</button><span class="muted">${t('tz_note')}</span></div>
    <div class="cal" role="grid" aria-label="${esc(title)}">
      ${dows.map((d) => `<div class="cal-dow" role="columnheader">${esc(d)}</div>`).join('')}
      ${cells.map(({ date }) => {
        if (!date) return '<div class="cal-cell off" role="gridcell"></div>';
        const k = key(date);
        const items = (ev.get(k) || []).sort((a, b) => (a.kind === 'dl' ? -1 : 1) - (b.kind === 'dl' ? -1 : 1));
        const shown = items.slice(0, 3);
        return `<div class="cal-cell${k === todayK ? ' today' : ''}" role="gridcell"><span class="cal-d">${date.getDate()}</span>
          ${shown.map((it) => `<button type="button" class="cal-ev ${it.kind}" data-id="${esc(it.c.id)}" style="--c:${ctx.colorOf(it.c)}" title="${esc(it.label)}">${it.kind === 'dl' ? '⏰ ' : ''}${esc(it.label)}</button>`).join('')}
          ${items.length > 3 ? `<span class="cal-more">${t('more', { n: items.length - 3 })}</span>` : ''}</div>`;
      }).join('')}
    </div>`;
  el.querySelectorAll<HTMLButtonElement>('[data-m]').forEach((b) => b.addEventListener('click', () => {
    const d = Number(b.dataset.m);
    calMonth = d === 0 ? new Date(new Date().getFullYear(), new Date().getMonth(), 1) : new Date(y, m + d, 1);
    renderCalendar(el, list, ctx);
  }));
  bindOpen(el, list, ctx);
}

// ------------------------------------------------------------------ Saved
let savedTimer = 0;
export function renderSaved(el: HTMLElement, ctx: ViewCtx) {
  const items = Object.values(ctx.saved).sort((a, b) => {
    const da = nextDeadline(a), db = nextDeadline(b);
    return (da ? Date.parse(da.utc!) : 1e15 + Date.parse(a.start || '2999-01-01')) - (db ? Date.parse(db.utc!) : 1e15 + Date.parse(b.start || '2999-01-01'));
  });
  const origin = new URL(BASE, location.href);
  const feedUrl = (slug: string) => new URL(api(`ics/${slug}.ics`), origin).href;
  el.innerHTML = `
    <div class="vhead"><h2>${t('saved')}</h2><span class="muted">${t('results', { n: items.length })}</span>
      ${items.length ? `<button type="button" class="btn" data-act="ics">⬇ ${t('saved_ics')}</button>` : ''}</div>
    ${items.length ? `<ul class="saved">${items.map((c) => {
      const d = nextDeadline(c);
      return `<li><button type="button" class="sv-open" data-id="${esc(c.id)}">
          <img src="${flagUrl(c.country)}" alt="" width="36" height="36" loading="lazy">
          <span class="sv-main"><b>${esc(c.name)} ${c.year}</b><small>${esc(placeLabel(c))} · ${esc(fmtRange(c))}</small></span>
          <span class="sv-count">${d ? `<small>${esc(dlLabel(d))}</small><span class="mono" data-utc="${esc(d.utc)}">${esc(fmtCountdown(d.utc!))}</span>` : `<small>${t('no_deadline')}</small>`}</span>
        </button><button type="button" class="sv-rm" data-rm="${esc(c.id)}" aria-label="${t('remove')} ${esc(c.name)}">✕</button></li>`;
    }).join('')}</ul>` : `<p class="empty">${t('saved_empty')}</p>`}
    <section class="feeds"><h3>${t('subscribe')}</h3><p class="muted">${t('subscribe_hint')}</p>
      <ul>${ctx.feeds.map((f) => `<li><a href="${esc(feedUrl(f.slug).replace(/^https?:/, 'webcal:'))}">📅 ${esc(f.name)}</a> <code>${esc(feedUrl(f.slug))}</code></li>`).join('')}</ul></section>`;
  el.querySelector('[data-act="ics"]')?.addEventListener('click', () => ctx.downloadSaved());
  el.querySelectorAll<HTMLButtonElement>('[data-rm]').forEach((b) => b.addEventListener('click', () => { ctx.removeSaved(b.dataset.rm!); renderSaved(el, ctx); }));
  el.querySelectorAll<HTMLButtonElement>('.sv-open').forEach((b) => b.addEventListener('click', () => ctx.open(ctx.saved[b.dataset.id!])));
  clearInterval(savedTimer);
  savedTimer = window.setInterval(() => {
    if (!el.isConnected || el.hidden) return;
    el.querySelectorAll<HTMLElement>('.mono[data-utc]').forEach((m) => { m.textContent = fmtCountdown(m.dataset.utc!); });
  }, 1000);
}

function bindOpen(el: HTMLElement, list: Conf[], ctx: ViewCtx) {
  const by = new Map(list.map((c) => [c.id, c]));
  el.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => b.addEventListener('click', () => { const c = by.get(b.dataset.id!); if (c) ctx.open(c); }));
}
