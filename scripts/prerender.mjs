// Post-build SEO: one prerendered HTML page per discipline (tabs + medical sub-disciplines),
// with title/description/canonical/OG/hreflang/JSON-LD and a crawlable conference list,
// plus sitemap.xml and robots.txt.  Env: SITE_URL (absolute, ends with "/"), BASE_URL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let SITE = process.env.SITE_URL || 'https://conf.oioi-academy.com/';
if (!SITE.endsWith('/')) SITE += '/';
let BASE = process.env.BASE_URL || '/';
if (!BASE.startsWith('/')) BASE = '/' + BASE;
if (!BASE.endsWith('/')) BASE += '/';

const distRoot = path.join(root, 'dist');
const dist = path.join(distRoot, BASE);
const tpl = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const meta = JSON.parse(fs.readFileSync(path.join(dist, 'api/v1/meta.json'), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = new Date().toISOString().slice(0, 10);

const DESC = {
  medicine: '麻醉、重症、疼痛、医学人工智能、综合医学与中国医学会议：地点、会期、摘要截止倒计时，一图看全。Anesthesiology, critical care, pain, medical AI and general medicine congresses with abstract deadline countdowns.',
  cs: '计算机科学会议（CCF / CORE / 清华 TH-CPL 分级）投稿截止倒计时与举办地地图，数据同步自 ccf-deadlines。CS conference deadlines on a world map.',
};

function load(slug) {
  try { return JSON.parse(fs.readFileSync(path.join(dist, `api/v1/${slug}.json`), 'utf8')).conferences; } catch { return []; }
}

function page({ slug, name, nameEn, confs, isRoot }) {
  const upcoming = confs.filter((c) => (c.end || c.start || `${c.year}-12-31`) >= today);
  const url = isRoot ? SITE : `${SITE}${slug}/`;
  const title = `${name} 学术会议地图与截止倒计时 · ${nameEn} conference deadlines · OiOi ConfMap`;
  const desc = DESC[slug] || `${name}（${nameEn}）重要学术会议的举办地、会期与投稿截止倒计时。${upcoming.length} upcoming ${nameEn} conferences on a holographic world map.`;
  const og = `${SITE}og.png`;
  const events = upcoming.filter((c) => c.start).slice(0, 40).map((c) => ({
    '@type': 'Event', name: `${c.name} ${c.year}`, startDate: c.start, endDate: c.end || c.start,
    eventAttendanceMode: c.format === 'virtual' ? 'https://schema.org/OnlineEventAttendanceMode' : c.format === 'hybrid' ? 'https://schema.org/MixedEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: c.format === 'virtual' ? { '@type': 'VirtualLocation', url: c.url || url } : { '@type': 'Place', name: c.venue || c.city || 'TBD', address: { '@type': 'PostalAddress', addressLocality: c.city || undefined, addressCountry: c.country || undefined } },
    ...(c.url ? { url: c.url } : {}),
    ...(c.organizer ? { organizer: { '@type': 'Organization', name: c.organizer } } : {}),
    description: c.full_name_en || c.name,
  }));
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'OiOi ConfMap', alternateName: '学术会议全息地图', url: SITE, inLanguage: ['zh-CN', 'en', 'ja'] },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: `${nameEn} conferences`, numberOfItems: events.length, itemListElement: events.map((e, i) => ({ '@type': 'ListItem', position: i + 1, item: e })) },
  ];
  const head = `
  <link rel="canonical" href="${esc(url)}" />
  <link rel="alternate" hreflang="zh-CN" href="${esc(url)}?lang=zh" />
  <link rel="alternate" hreflang="en" href="${esc(url)}?lang=en" />
  <link rel="alternate" hreflang="ja" href="${esc(url)}?lang=ja" />
  <link rel="alternate" hreflang="x-default" href="${esc(url)}" />
  <link rel="alternate" type="text/calendar" title="${esc(nameEn)} (iCal)" href="${esc(SITE)}api/v1/ics/${esc(slug)}.ics" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="OiOi ConfMap" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${esc(url)}" />
  <meta property="og:image" content="${esc(og)}" />
  <meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${esc(og)}" />
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
  const body = `<h1>${esc(name)} · ${esc(nameEn)} — OiOi ConfMap</h1><p>${esc(desc)}</p><ul>${upcoming.slice(0, 250).map((c) =>
    `<li><a href="${esc(c.url || c.source || url)}" rel="noopener">${esc(c.name)} ${c.year}</a> — ${esc(c.start || 'TBD')}${c.end && c.end !== c.start ? ' – ' + esc(c.end) : ''}, ${esc(c.city || 'TBD')}${c.country_name ? ', ' + esc(c.country_name) : ''}${c.deadlines?.length ? ' · deadlines: ' + c.deadlines.map((d) => `${d.type} ${d.date}${d.timezone ? ' ' + d.timezone : ''}`).join('; ') : ''}</li>`).join('')}</ul>`;
  let html = tpl
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(desc)}" />`)
    .replace('<!--SEO_HEAD-->', head)
    .replace('<!--SEO_BODY-->', body);
  const out = isRoot ? path.join(dist, 'index.html') : path.join(dist, slug, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  return url;
}

const urls = [];
const first = meta.tabs[0];
for (const tab of meta.tabs) {
  const confs = load(tab.slug);
  urls.push(page({ slug: tab.slug, name: tab.names.zh, nameEn: tab.names.en, confs }));
  for (const ch of tab.children || []) {
    urls.push(page({ slug: ch.slug, name: ch.names.zh, nameEn: ch.names.en, confs: load(ch.slug) }));
  }
}
// root page last (it overwrites the template file)
urls.unshift(page({ slug: first.slug, name: first.names.zh, nameEn: first.names.en, confs: load(first.slug), isRoot: true }));

fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
// Cloudflare Pages: long cache for hashed assets / flags, short for API + HTML
fs.writeFileSync(path.join(distRoot, '_headers'), `${BASE}assets/*\n  Cache-Control: public, max-age=31536000, immutable\n${BASE}flags/*\n  Cache-Control: public, max-age=2592000\n${BASE}geo/*\n  Cache-Control: public, max-age=604800\n${BASE}api/*\n  Cache-Control: public, max-age=1800\n  Access-Control-Allow-Origin: *\n${BASE}api/v1/ics/*\n  Content-Type: text/calendar; charset=utf-8\n${BASE}sw.js\n  Cache-Control: no-cache\n`);
console.log(`prerendered ${urls.length} pages for ${SITE} (base ${BASE})`);
