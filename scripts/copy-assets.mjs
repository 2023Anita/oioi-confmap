// Copies self-hosted third-party assets into public/ (no CDNs: must load fast in mainland China).
//   flag-icons (MIT)          → public/flags/{1x1,4x3}/*.svg
//   world-atlas (ISC; Natural Earth, public domain) → public/geo/countries-110m.geojson + countries-50m.topo.json
//   licence texts             → public/licenses/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nm = (...p) => path.join(root, 'node_modules', ...p);
const pub = (...p) => path.join(root, 'public', ...p);
const mk = (d) => fs.mkdirSync(d, { recursive: true });

for (const kind of ['1x1', '4x3']) {
  const src = nm('flag-icons', 'flags', kind);
  const dst = pub('flags', kind);
  mk(dst);
  for (const f of fs.readdirSync(src)) {
    const out = path.join(dst, f);
    if (!fs.existsSync(out)) fs.copyFileSync(path.join(src, f), out);
  }
}

// 110m as GeoJSON for the first paint (~50 KB gz); 50m kept as TopoJSON (~240 KB gz), loaded when idle.
const iso = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'iso-numeric.json'), 'utf8'));
const isoOf = (id) => iso[String(id).padStart(3, '0')] || '';
mk(pub('geo'));
{
  const out = pub('geo', 'countries-110m.geojson');
  if (!fs.existsSync(out)) {
    const topo = JSON.parse(fs.readFileSync(nm('world-atlas', 'countries-110m.json'), 'utf8'));
    const fc = feature(topo, topo.objects.countries);
    const round = (c) => (typeof c[0] === 'number' ? [Math.round(c[0] * 100) / 100, Math.round(c[1] * 100) / 100] : c.map(round));
    fc.features = fc.features.map((f, i) => ({
      type: 'Feature', id: i + 1, properties: { iso: isoOf(f.id), name: f.properties.name },
      geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
    }));
    fs.writeFileSync(out, JSON.stringify(fc));
  }
}
{
  const out = pub('geo', 'countries-50m.topo.json');
  if (!fs.existsSync(out)) {
    const topo = JSON.parse(fs.readFileSync(nm('world-atlas', 'countries-50m.json'), 'utf8'));
    for (const g of topo.objects.countries.geometries) g.properties = { iso: isoOf(g.id), name: g.properties.name };
    fs.writeFileSync(out, JSON.stringify(topo));
  }
}
try { fs.unlinkSync(pub('geo', 'countries.geojson')); } catch {}

mk(pub('licenses'));
const lic = [
  [nm('flag-icons', 'LICENSE'), 'flag-icons-MIT.txt'],
  [nm('maplibre-gl', 'LICENSE.txt'), 'maplibre-gl-BSD-3.txt'],
  [nm('world-atlas', 'LICENSE'), 'world-atlas-ISC.txt'],
  [nm('topojson-client', 'LICENSE'), 'topojson-client-ISC.txt'],
];
for (const [src, name] of lic) if (fs.existsSync(src)) fs.copyFileSync(src, pub('licenses', name));
for (const f of fs.readdirSync(path.join(root, 'licenses'))) fs.copyFileSync(path.join(root, 'licenses', f), pub('licenses', f));
console.log('assets ready');
