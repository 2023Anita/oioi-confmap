import type { Conf } from './data';
import { dlLabel } from './data';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ''; }
    cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const d8 = (iso: string) => iso.replace(/-/g, '');
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

export function buildIcs(confs: Conf[], name = 'OiOi ConfMap'): string {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OiOi Academy//OiOi ConfMap//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`];
  const st = stamp();
  for (const c of confs) {
    const where = [c.venue, c.city, c.country_name].filter((x) => x && x !== 'TBD').join(', ');
    if (c.start) {
      const end = new Date(Date.parse((c.end || c.start) + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
      L.push('BEGIN:VEVENT', `UID:${c.id}@confmap.oioi-academy.com`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${d8(c.start)}`,
        `DTEND;VALUE=DATE:${d8(end)}`, fold(`SUMMARY:${esc(`${c.name} ${c.year}`)}`));
      if (where) L.push(fold(`LOCATION:${esc(where)}`));
      if (c.url) L.push(fold(`URL:${c.url}`));
      L.push(fold(`DESCRIPTION:${esc([c.full_name_en, c.full_name_zh, c.url].filter(Boolean).join('\n'))}`), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    }
    c.deadlines.forEach((d, i) => {
      if (!d.utc) return;
      const t = d.utc.replace(/[-:]/g, '');
      L.push('BEGIN:VEVENT', `UID:${c.id}-${d.type}-${i}@confmap.oioi-academy.com`, `DTSTAMP:${st}`, `DTSTART:${t}`, `DTEND:${t}`,
        fold(`SUMMARY:${esc(`⏰ ${c.name} ${c.year} · ${dlLabel(d)}`)}`), fold(`DESCRIPTION:${esc([d.label, d.note, c.url].filter(Boolean).join('\n'))}`),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P3D', fold(`DESCRIPTION:${esc(`${c.name} ${dlLabel(d)}`)}`), 'END:VALARM', 'END:VEVENT');
    });
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}

export function downloadIcs(confs: Conf[], filename: string, name?: string) {
  const blob = new Blob([buildIcs(confs, name)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
