import type { Conf } from './data';
import { DAY, confEndMs, confStartMs, daysLeft, dlLabel, flagUrl, fmtCountdown, fmtLocal, fmtRange, fullName, nextDeadline } from './data';
import { countryName, t } from './i18n';
import type { MapApi } from './map';

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));

export interface HoloCtx {
  map: MapApi | null; // null → modal (timeline / calendar / saved views)
  simple: boolean;
  color: string;
  isSaved(id: string): boolean;
  toggleSave(c: Conf): boolean;
  addToCalendar(c: Conf): void;
  share(c: Conf): void;
  onClose(): void;
  tagText(c: Conf): string;
}

const root = () => document.getElementById('holo-root')!;
const fx = () => document.getElementById('fx')!;
let current: { c: Conf; ctx: HoloCtx; card: HTMLElement; beam?: HTMLElement; timer: number; unbind?: () => void; lastFocus: Element | null } | null = null;

const isMobile = () => window.innerWidth < 720;

function ringSvg(c: Conf) {
  const d = nextDeadline(c);
  const R = 52, C = 2 * Math.PI * R;
  let big = '—', small = t('no_deadline'), frac = 0, mono = '', kind = '';
  if (d) {
    const left = daysLeft(d.utc!);
    big = String(Math.max(0, Math.floor(left)));
    small = t('days');
    kind = dlLabel(d);
    frac = Math.max(0.03, Math.min(1, left / 180));
    mono = fmtCountdown(d.utc!);
  } else {
    const now = Date.now();
    if (confEndMs(c) < now) small = t('ended');
    else if (confStartMs(c) <= now) small = t('ongoing');
    else if (c.start) { big = String(Math.ceil((confStartMs(c) - now) / DAY)); small = t('days_to_open'); frac = Math.max(0.03, Math.min(1, Number(big) / 365)); }
  }
  return `<div class="ring" role="timer" aria-label="${esc(big)} ${esc(small)} ${esc(kind)}">
    <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="track" cx="60" cy="60" r="${R}"/><circle class="bar" cx="60" cy="60" r="${R}" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/></svg>
    <div class="ring-txt"><b>${esc(big)}</b><small>${esc(small)}</small>${kind ? `<small class="kind">${esc(kind)}</small>` : ''}</div></div>
    ${mono ? `<div class="mono-count" data-utc="${esc(d!.utc)}">${esc(mono)}</div>` : ''}`;
}

function deadlinesHtml(c: Conf) {
  if (!c.deadlines.length) return `<p class="muted">${t('no_deadline')}</p>`;
  const now = Date.now();
  return `<ul class="dls">${c.deadlines.map((d) => {
    const closed = d.utc ? Date.parse(d.utc) < now : false;
    const local = d.utc ? fmtLocal(d.utc) : 'TBD';
    const orig = d.date !== 'TBD' ? `${d.date} ${d.time || ''} ${d.timezone || 'TZ?'}` : '';
    return `<li class="${closed ? 'closed' : ''}"><span class="k">${esc(dlLabel(d))}</span>
      <span class="v"><span><b>${esc(local)}</b>${closed ? ` · <em>${t('closed')}</em>` : ''}</span><small>${esc(orig)}${d.tz_unknown ? ' · ⚠ ' + esc(t('tz_unknown')) : ''}</small>
      ${d.label ? `<small>${esc(d.label)}</small>` : ''}</span></li>`;
  }).join('')}</ul>`;
}

function cardHtml(c: Conf, ctx: HoloCtx) {
  const saved = ctx.isSaved(c.id);
  const fmt = t(c.format);
  const cn = countryName(c.country, c.country_name);
  const tags = ctx.tagText(c);
  const long = c.name.length > 26;
  return `
  <button class="x" type="button" aria-label="${t('close')}" data-act="close">×</button>
  <div class="holo-inner">
    <header class="h-head">
      <img class="h-flag" src="${flagUrl(c.country, '4x3')}" alt="${esc(cn)}" width="56" height="42">
      <div class="h-place"><b>${esc(c.city || 'TBD')}</b><span>${esc(cn || t('virtual'))}</span></div>
    </header>
    <h2 class="h-title${long ? ' long' : ''}" id="holo-title">${esc(c.name)} <span>${c.year}</span></h2>
    <p class="h-full">${esc(fullName(c))}</p>
    <p class="h-dates">${esc(fmtRange(c))}${c.venue ? ` · ${esc(c.venue)}` : ''}</p>
    ${ringSvg(c)}
    <div class="h-badges">
      <span class="pill"><i class="dot"></i>${esc(fmt)}</span>
      ${c.cme ? `<span class="pill ok" title="${esc(c.cme)}">✓ ${t('cme')}</span>` : ''}
      ${tags ? `<span class="pill tag">${esc(tags)}</span>` : ''}
      ${c.confidence === 'medium' ? `<span class="pill warn" title="${esc(t('confidence_medium'))}">${t('medium')}</span>` : ''}
    </div>
    <section class="h-sec"><h3>${t('deadlines')} <small>(${t('your_time')})</small></h3>${deadlinesHtml(c)}</section>
    <dl class="h-meta">
      ${c.organizer ? `<dt>${t('organizer')}</dt><dd>${esc(c.organizer)}</dd>` : ''}
      ${c.cme ? `<dt>${t('cme')}</dt><dd>${esc(c.cme)}</dd>` : ''}
      ${c.notes ? `<dt>ⓘ</dt><dd>${esc(c.notes)}</dd>` : ''}
      ${c.source ? `<dt>${t('source')}</dt><dd><a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(new URL(c.source).hostname)}</a>${c.checked ? ` · ${t('checked')} ${esc(c.checked)}` : ''}</dd>` : ''}
    </dl>
  </div>
  <div class="h-actions">
      <button type="button" class="btn ${saved ? 'on' : ''}" data-act="save" aria-pressed="${saved}">${saved ? '★ ' + t('unsave') : '☆ ' + t('save')}</button>
      <button type="button" class="btn" data-act="cal">${t('add_cal')}</button>
      <button type="button" class="btn" data-act="share">${t('share')}</button>
      ${c.url ? `<a class="btn primary" href="${esc(c.url)}" target="_blank" rel="noopener">${t('official')} ↗</a>` : ''}
  </div>`;
}

function tick() {
  if (!current) return;
  current.card.querySelectorAll<HTMLElement>('.mono-count').forEach((el) => { el.textContent = fmtCountdown(el.dataset.utc!); });
}

export function openHolo(c: Conf, ctx: HoloCtx) {
  closeHolo(true);
  const mode = !ctx.map || c.lat == null ? 'modal' : isMobile() ? 'sheet' : 'float';
  const card = document.createElement('div');
  card.className = `holo-card ${mode}${ctx.simple ? ' simple' : ' enter'}`;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', mode === 'modal' ? 'true' : 'false');
  card.setAttribute('aria-labelledby', 'holo-title');
  card.style.setProperty('--accent', ctx.color);
  card.innerHTML = cardHtml(c, ctx) + (ctx.simple ? '' : '<span class="scan" aria-hidden="true"></span>');
  const backdrop = mode === 'modal' ? Object.assign(document.createElement('div'), { className: 'holo-backdrop' }) : null;
  if (backdrop) { backdrop.addEventListener('click', () => closeHolo()); root().appendChild(backdrop); }
  root().appendChild(card);
  const lastFocus = document.activeElement;
  current = { c, ctx, card, timer: window.setInterval(tick, 1000), lastFocus };

  card.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'close') closeHolo();
    else if (act === 'save') {
      const on = ctx.toggleSave(c);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '★ ' + t('unsave') : '☆ ' + t('save');
    } else if (act === 'cal') ctx.addToCalendar(c);
    else if (act === 'share') ctx.share(c);
  });

  if (mode !== 'modal' && ctx.map) {
    const beam = document.createElement('div');
    beam.className = 'beam' + (ctx.simple ? ' simple' : '');
    beam.style.setProperty('--accent', ctx.color);
    beam.innerHTML = '<span class="col"></span><span class="core"></span><span class="rip r1"></span><span class="rip r2"></span><span class="rip r3"></span><span class="base"></span>';
    fx().appendChild(beam);
    current.beam = beam;
    const m = ctx.map;
    const place = () => {
      if (!current || current.c !== c) return;
      const p = m.project(c.lon!, c.lat!);
      const main = document.getElementById('main')!.getBoundingClientRect();
      const beamH = mode === 'sheet' ? Math.max(60, Math.min(150, p.y - 70)) : 120;
      beam.style.transform = `translate(${p.x}px, ${p.y}px)`;
      beam.style.setProperty('--h', `${beamH}px`);
      beam.style.opacity = p.visible ? '1' : '0';
      if (mode === 'float') {
        const w = card.offsetWidth;
        const yBottom = p.y - beamH + 6;           // card sits on top of the beam
        const avail = yBottom - 10;
        if (avail >= 430) {
          card.classList.remove('side');
          card.style.maxHeight = `${Math.min(avail, main.height - 20)}px`;
          const hgt = card.offsetHeight;
          card.style.left = `${Math.max(12, Math.min(main.width - w - 12, p.x - w / 2)) + main.left}px`;
          card.style.top = `${Math.max(main.top + 10, main.top + yBottom - hgt)}px`;
        } else {                                   // not enough room above: float beside the beam
          card.classList.add('side');
          card.style.maxHeight = `${main.height - 20}px`;
          const hgt = card.offsetHeight;
          const right = p.x + 60 + w < main.width - 12;
          card.style.left = `${main.left + (right ? p.x + 60 : Math.max(12, p.x - 60 - w))}px`;
          card.style.top = `${main.top + Math.max(10, Math.min(main.height - hgt - 10, p.y - beamH - hgt / 2))}px`;
        }
      }
    };
    const onMove = () => requestAnimationFrame(place);
    m.map.on('move', onMove);
    window.addEventListener('resize', onMove);
    current.unbind = () => { m.map.off('move', onMove); window.removeEventListener('resize', onMove); };
    place();
    requestAnimationFrame(place);
  }
  setTimeout(() => card.querySelector<HTMLElement>('.x')?.focus({ preventScroll: true }), ctx.simple ? 0 : 350);
}

export function isOpen() { return !!current; }
export function openId() { return current?.c.id || ''; }

export function closeHolo(instant = false) {
  if (!current) return;
  const { card, beam, timer, unbind, ctx, lastFocus } = current;
  current = null;
  clearInterval(timer);
  unbind?.();
  root().querySelector('.holo-backdrop')?.remove();
  const done = () => { card.remove(); beam?.remove(); };
  if (instant || ctx.simple) { done(); } else {
    const r = card.getBoundingClientRect();
    let tx = r.left + r.width / 2, ty = r.bottom + 120;
    if (beam) {
      const br = beam.querySelector('.base')!.getBoundingClientRect();
      tx = br.left + br.width / 2; ty = br.top + br.height / 2;
    }
    dissolve(r, tx, ty, ctx.color);
    card.classList.add('leave');
    beam?.classList.add('leave');
    setTimeout(done, 900);
  }
  if (!instant) {
    ctx.onClose();
    if (lastFocus instanceof HTMLElement) lastFocus.focus({ preventScroll: true });
  }
}

/** Card → particles that stream back down into the beam. */
function dissolve(r: DOMRect, tx: number, ty: number, color: string) {
  const cv = document.createElement('canvas');
  cv.className = 'particles';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.appendChild(cv);
  const g = cv.getContext('2d')!;
  g.scale(dpr, dpr);
  const N = 260;
  const ps = Array.from({ length: N }, () => {
    const x = r.left + Math.random() * r.width, y = r.top + Math.random() * r.height;
    return { x, y, x0: x, y0: y, d: Math.random() * 0.35, s: 0.8 + Math.random() * 1.8, c: Math.random() < 0.18 ? '#B794FF' : color };
  });
  const t0 = performance.now(), T = 850;
  const frame = (now: number) => {
    const k = (now - t0) / T;
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.globalCompositeOperation = 'lighter';
    for (const p of ps) {
      const u = Math.max(0, Math.min(1, (k - p.d) / (1 - p.d)));
      const e = u * u * (3 - 2 * u);
      const swirl = Math.sin(u * Math.PI) * 30 * (p.x0 < tx ? -1 : 1);
      p.x = p.x0 + (tx - p.x0) * e + swirl * (1 - e);
      p.y = p.y0 + (ty - p.y0) * e;
      g.globalAlpha = (1 - u) * 0.9 + 0.1;
      g.fillStyle = p.c;
      g.beginPath();
      g.arc(p.x, p.y, p.s * (1 - u * 0.6), 0, Math.PI * 2);
      g.fill();
    }
    if (k < 1.05) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}
