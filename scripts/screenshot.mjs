// Screenshots for README / OG image.  Usage: npm run build && npm run screenshots
// Needs: npx playwright install chromium   (devDependency "playwright")
// Serves dist/ on a local port, opens the app with ?fx=1 (effects forced on, even on software GL).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const out = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ics': 'text/calendar', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(dist, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) f = path.join(dist, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4179, r));
const URL0 = 'http://localhost:4179';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shots = [];
async function shot(name, { width, height, mobile = false, url, action, wait = 3500, theme }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, locale: 'zh-CN', timezoneId: 'Asia/Shanghai', colorScheme: theme === 'light' ? 'light' : 'dark' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (theme) await page.addInitScript((t) => localStorage.setItem('confmap:prefs', JSON.stringify({ theme: t })), theme);
  await page.goto(URL0 + url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('body.map-ready', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(wait);
  if (action) await action(page);
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file });
  shots.push(file);
  if (errors.length) console.log(name, 'console errors:', errors.slice(0, 5));
  await ctx.close();
}
const openFirst = async (page, sel = '.row') => {
  // stop the idle spin, then open the first conference that has a live deadline
  const id = await page.evaluate((s) => {
    const rows = [...document.querySelectorAll(s)];
    const r = rows.find((x) => x.querySelector('.mono')) || rows[0];
    return r?.dataset.id;
  }, sel);
  if (!id) return;
  await page.click(`.row[data-id="${id}"]`);
  await page.waitForTimeout(4800);
};
const only = process.argv[2];
const jobs = {
  'desktop-globe': () => shot('desktop-globe', { width: 1440, height: 900, url: '/medicine/?fx=1&lang=zh', wait: 4500 }),
  'desktop-hologram': () => shot('desktop-hologram', { width: 1440, height: 900, url: '/anesthesiology/?fx=1&lang=en', action: (p) => openFirst(p) }),
  'desktop-cs-light': () => shot('desktop-cs-light', { width: 1440, height: 900, url: '/cs/?fx=1&lang=en', theme: 'light' }),
  'desktop-timeline': () => shot('desktop-timeline', { width: 1440, height: 900, url: '/medicine/?fx=1&lang=zh&v=timeline', wait: 2500 }),
  'mobile-globe': () => shot('mobile-globe', { width: 390, height: 844, mobile: true, url: '/medicine/?fx=1&lang=zh', wait: 4500 }),
  'mobile-hologram': () => shot('mobile-hologram', { width: 390, height: 844, mobile: true, url: '/medicine/?fx=1&lang=ja', action: async (p) => { await p.click('[data-act="drawer"]'); await p.waitForTimeout(500); await openFirst(p); } }),
};
for (const [k, fn] of Object.entries(jobs)) if (!only || only.split(',').includes(k)) await fn();
await browser.close();
server.close();
console.log(shots.join('\n'));
