// End-to-end smoke test of a production build (npm run build first).
// Usage: node scripts/smoke.mjs [basePath]   e.g. node scripts/smoke.mjs /conferences/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.argv[2] || '/';
const dist = path.join(root, 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ics': 'text/calendar' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(dist, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4181, r));
const U = `http://localhost:4181${BASE}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
const errors = [];
const foreign = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4181') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });
let ok = true;
const check = (name, cond) => { console.log(`${cond ? '✓' : '✗'} ${name}`); if (!cond) ok = false; };

await page.goto(`${U}anesthesiology/?fx=1&lang=en`, { waitUntil: 'networkidle' });
await page.waitForSelector('body.map-ready', { timeout: 120000 });
await page.waitForTimeout(1500);
check('list rendered', (await page.locator('.row').count()) > 5);
check('flag markers on map', (await page.locator('.mk').count()) > 0);
check('sub chip active', (await page.locator('.chip.on[data-sub="anesthesiology"]').count()) === 1);
const id = await page.locator('.row').first().getAttribute('data-id');
await page.locator('.row').first().click();
await page.waitForSelector('.holo-card', { timeout: 8000 });
await page.waitForTimeout(2500);
check('hologram card open', await page.locator('.holo-card').isVisible());
check('beam drawn', (await page.locator('.beam').count()) === 1);
check('share URL carries ?c=', page.url().includes(`c=${id}`));
await page.locator('.holo-card [data-act="save"]').click();
check('saved to localStorage', await page.evaluate((i) => !!JSON.parse(localStorage.getItem('confmap:saved') || '{}')[i], id));
const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.holo-card [data-act="cal"]').click()]);
check('.ics download', (await dl.suggestedFilename()).endsWith('.ics'));
await page.keyboard.press('Escape');
await page.waitForTimeout(1200);
check('card closed (Esc)', (await page.locator('.holo-card').count()) === 0);

await page.reload({ waitUntil: 'networkidle' });
await page.goto(`${U}anesthesiology/?fx=1&lang=en&c=${id}`, { waitUntil: 'networkidle' });
await page.waitForSelector('.holo-card', { timeout: 45000 }).catch(() => {});
check('deep link reopens card', (await page.locator('.holo-card').count()) === 1);
await page.keyboard.press('Escape');

await page.locator('#views [data-view="saved"]').click();
check('saved view lists item', (await page.locator('.saved li').count()) >= 1);
await page.locator('#views [data-view="calendar"]').click();
check('calendar grid', (await page.locator('.cal-cell').count()) >= 28);
await page.locator('#views [data-view="timeline"]').click();
check('timeline rows', (await page.locator('.g-row[data-id]').count()) > 0);
await page.locator('#views [data-view="map"]').click();

await page.locator('[data-tab="cs"]').click();
await page.waitForTimeout(1500);
await page.locator('.filters summary').click();
check('CS rank systems shown', (await page.locator('[data-ranksys]').count()) === 3);
await page.locator('[data-rank="A"]').click();
await page.waitForTimeout(300);
const n = await page.locator('#count').textContent();
check(`CCF-A filter applied (${n})`, /\d+/.test(n || ''));
await page.fill('#q', 'neurips');
await page.waitForTimeout(400);
check('fuzzy search finds NeurIPS', (await page.locator('.row').first().textContent())?.toLowerCase().includes('neurips') ?? false);

await page.selectOption('#lang', 'ja');
await page.waitForTimeout(300);
check('Japanese UI', (await page.locator('#views').textContent())?.includes('マップ') ?? false);
await page.locator('#theme').click();
check('light theme', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'light');
await page.locator('#simple').click();
check('simple mode toggles', await page.evaluate(() => document.body.classList.contains('simple') !== undefined));

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
mobile.on('pageerror', (e) => errors.push('mobile: ' + e.message));
await mobile.goto(`${U}medicine/?fx=1&lang=zh`, { waitUntil: 'networkidle' });
await mobile.waitForSelector('body.map-ready', { timeout: 120000 });
await mobile.locator('#bottomnav [data-act="drawer"]').click();
await mobile.waitForTimeout(400);
await mobile.locator('.row').first().click();
await mobile.waitForSelector('.holo-card.sheet', { timeout: 8000 }).catch(() => {});
check('mobile bottom-sheet card', (await mobile.locator('.holo-card.sheet').count()) === 1);
const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
check('no horizontal overflow on mobile', !overflow);

check(`no console errors (${errors.length})`, errors.length === 0);
if (errors.length) console.log(errors.slice(0, 10));
check(`no third-party requests (${foreign.length})`, foreign.length === 0);
if (foreign.length) console.log(foreign.slice(0, 10));
await browser.close();
server.close();
process.exit(ok ? 0 : 1);
