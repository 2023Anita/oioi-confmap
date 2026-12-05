import maplibregl, { type GeoJSONSource, type Map as MLMap, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Conf } from './data';
import { BASE, flagUrl, isUrgent } from './data';
import { countryName, t } from './i18n';

type FC = GeoJSON.FeatureCollection;

const PALETTE = {
  dark: { ocean: '#06142b', land: '#0b1d36', has: '#0f2a4a', hover: '#14406a', line: '#4FF5FF', lights: '#ffd27a', space: '#050A18' },
  light: { ocean: '#cfe3f3', land: '#f4f8fc', has: '#e3f1fb', hover: '#bfe6f7', line: '#1789a8', lights: '#f59e0b', space: '#e9f1f8' },
};

export interface MapApi {
  map: MLMap;
  setConfs(list: Conf[], colorOf: (c: Conf) => string): void;
  setTheme(theme: 'dark' | 'light'): void;
  setProjection(p: 'globe' | 'mercator'): void;
  flyToConf(c: Conf, opts?: { offsetY?: number; simple?: boolean }): Promise<void>;
  flyTo(lon: number, lat: number, zoom?: number): void;
  project(lon: number, lat: number): { x: number; y: number; visible: boolean };
  setCountryCounts(m: Map<string, number>): void;
  upgradeBorders(): void;
  resize(): void;
}

export interface MapHandlers {
  onSelect(id: string): void;
  onStack(ids: string[], lon: number, lat: number): void;
  onCountry(cc: string): void;
}

export async function createMap(el: HTMLElement, opts: { theme: 'dark' | 'light'; projection: 'globe' | 'mercator'; simple: boolean },
  h: MapHandlers): Promise<MapApi> {
  const P = PALETTE[opts.theme];
  const [countries, lightsRaw] = await Promise.all([
    fetch(`${BASE}geo/countries-110m.geojson`).then((r) => r.json()) as Promise<FC>,
    fetch(`${BASE}geo/lights.json`).then((r) => r.json()).catch(() => []) as Promise<[number, number, number][]>,
  ]);
  let geoData: FC = countries;
  const lights: FC = {
    type: 'FeatureCollection',
    features: lightsRaw.map(([x, y, s]) => ({ type: 'Feature', properties: { s }, geometry: { type: 'Point', coordinates: [x, y] } })),
  };
  const style: StyleSpecification = {
    version: 8,
    projection: { type: opts.projection },
    sources: {
      countries: { type: 'geojson', data: countries },
      lights: { type: 'geojson', data: lights },
      confs: {
        type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 44, clusterMaxZoom: 7,
        clusterProperties: { n: ['+', ['get', 'n']], urgent: ['+', ['get', 'urgent']], cc: [['coalesce', ['accumulated'], ['get', 'cc']], ['get', 'cc']], color: [['coalesce', ['accumulated'], ['get', 'color']], ['get', 'color']] },
      },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': P.ocean } },
      {
        id: 'country-fill', type: 'fill', source: 'countries',
        paint: {
          'fill-color': ['case', ['boolean', ['feature-state', 'hover'], false], P.hover, ['boolean', ['feature-state', 'has'], false], P.has, P.land],
          'fill-opacity': 1,
        },
      },
      {
        id: 'lights', type: 'circle', source: 'lights',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, ['*', 0.55, ['get', 's']], 4, ['*', 1.6, ['get', 's']], 8, ['*', 4, ['get', 's']]],
          'circle-color': P.lights, 'circle-blur': 0.9,
          'circle-opacity': opts.theme === 'dark' ? ['interpolate', ['linear'], ['zoom'], 0, 0.55, 6, 0.4] : 0.18,
        },
      },
      { id: 'border-glow', type: 'line', source: 'countries', paint: { 'line-color': P.line, 'line-width': 3.2, 'line-blur': 3, 'line-opacity': opts.theme === 'dark' ? 0.22 : 0.12 } },
      { id: 'border', type: 'line', source: 'countries', paint: { 'line-color': P.line, 'line-width': 0.7, 'line-opacity': opts.theme === 'dark' ? 0.6 : 0.5 } },
      {
        id: 'border-hover', type: 'line', source: 'countries',
        paint: { 'line-color': P.line, 'line-width': 2.2, 'line-blur': 0.6, 'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 1, 0] },
      },
      { id: 'conf-anchor', type: 'circle', source: 'confs', paint: { 'circle-radius': 2, 'circle-opacity': 0, 'circle-stroke-opacity': 0 } },
    ],
    sky: skyFor(opts.theme),
    light: { anchor: 'viewport', position: [1.5, 180, 12], intensity: 0.5 },
  };
  const map = new maplibregl.Map({
    container: el, style, center: [112, 22], zoom: globeZoom(el), minZoom: 0.5, maxZoom: 12,
    attributionControl: false, renderWorldCopies: false, dragRotate: true, pitchWithRotate: true, maxPitch: 60,
    fadeDuration: 0, canvasContextAttributes: { antialias: !opts.simple, powerPreference: 'high-performance' },
  } as maplibregl.MapOptions);
  map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'bottom-right');
  map.keyboard.enable();

  // ---------------------------------------------------------------- countries: hover + counts
  const isoToIds = new Map<string, number[]>();
  const indexCountries = () => {
    isoToIds.clear();
    for (const f of geoData.features) {
      const iso = (f.properties as { iso: string }).iso;
      if (!iso) continue;
      const a = isoToIds.get(iso) || [];
      a.push(f.id as number);
      isoToIds.set(iso, a);
    }
  };
  indexCountries();
  let counts = new Map<string, number>();
  const applyHas = () => {
    for (const [iso, ids] of isoToIds) for (const id of ids) map.setFeatureState({ source: 'countries', id }, { has: (counts.get(iso) || 0) > 0 });
  };
  const tip = document.getElementById('tooltip')!;
  let hoverIso = '';
  const setHover = (iso: string) => {
    if (iso === hoverIso) return;
    for (const id of isoToIds.get(hoverIso) || []) map.setFeatureState({ source: 'countries', id }, { hover: false });
    hoverIso = iso;
    for (const id of isoToIds.get(iso) || []) map.setFeatureState({ source: 'countries', id }, { hover: true });
  };
  map.on('mousemove', 'country-fill', (e) => {
    const f = e.features?.[0];
    const iso = (f?.properties as { iso?: string })?.iso || '';
    setHover(iso);
    if (!iso) { tip.hidden = true; return; }
    const n = counts.get(iso) || 0;
    tip.innerHTML = `<img src="${flagUrl(iso)}" alt="" width="20" height="20"><span>${countryName(iso, (f?.properties as { name?: string })?.name)}</span><b>${n}</b>`;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    tip.style.transform = `translate(${Math.min(e.point.x + 14, r.width - 200)}px, ${e.point.y + 14}px)`;
  });
  map.on('mouseleave', 'country-fill', () => { setHover(''); tip.hidden = true; });
  map.on('click', 'country-fill', (e) => {
    const iso = (e.features?.[0]?.properties as { iso?: string })?.iso;
    if (iso && (counts.get(iso) || 0) > 0 && !(e.originalEvent.target as HTMLElement).closest('.mk')) h.onCountry(iso);
  });

  // ---------------------------------------------------------------- conference markers (HTML flag badges)
  const markers = new Map<string, maplibregl.Marker>();
  let onScreen = new Map<string, maplibregl.Marker>();
  const byId = new Map<string, string[]>();

  function badge(cc: string, color: string, n: number, urgent: boolean, label: string): HTMLElement {
    const b = document.createElement('button');
    b.className = 'mk' + (urgent ? ' urgent' : '') + (n > 1 ? ' multi' : '');
    b.style.setProperty('--ring', color);
    b.setAttribute('aria-label', label);
    b.innerHTML = `<span class="halo"></span><img src="${flagUrl(cc)}" alt="" loading="lazy" decoding="async" width="28" height="28">${n > 1 ? `<span class="n">${n}</span>` : ''}`;
    return b;
  }

  function updateMarkers() {
    const feats = map.querySourceFeatures('confs');
    const next = new Map<string, maplibregl.Marker>();
    for (const f of feats) {
      const p = f.properties as Record<string, unknown>;
      const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
      const isCluster = !!p.cluster;
      const key = isCluster ? `c${p.cluster_id}:${p.n}` : `p${p.key}`;
      if (next.has(key)) continue;
      let m = markers.get(key);
      if (!m) {
        const n = Number(p.n) || 1;
        const cc = String(p.cc || '');
        const el2 = badge(cc, String(p.color || '#4FF5FF'), n, Number(p.urgent) > 0, `${countryName(cc)} · ${n} ${t('conferences')}`);
        el2.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (isCluster) {
            const src = map.getSource('confs') as GeoJSONSource;
            src.getClusterExpansionZoom(Number(p.cluster_id)).then((z) => {
              map.easeTo({ center: coords, zoom: Math.min(z + 0.3, 11), duration: 700 });
            });
          } else {
            const ids = byId.get(String(p.key)) || [];
            if (ids.length === 1) h.onSelect(ids[0]); else h.onStack(ids, coords[0], coords[1]);
          }
        });
        m = new maplibregl.Marker({ element: el2, anchor: 'center', opacityWhenCovered: '0' }).setLngLat(coords);
        if (isCluster) {
          // flag of the country with most conferences in the cluster
          (map.getSource('confs') as GeoJSONSource).getClusterLeaves(Number(p.cluster_id), 500, 0).then((leaves) => {
            const tally = new Map<string, number>();
            for (const l of leaves) { const q = l.properties as { cc: string; n: number }; tally.set(q.cc, (tally.get(q.cc) || 0) + (q.n || 1)); }
            const best = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
            const img = el2.querySelector('img');
            if (best && img) img.src = flagUrl(best[0]);
            if (tally.size > 1) el2.classList.add('mixed');
          }).catch(() => {});
        }
        markers.set(key, m);
      }
      next.set(key, m);
      if (!onScreen.has(key)) m.addTo(map);
    }
    for (const [k, m] of onScreen) if (!next.has(k)) m.remove();
    onScreen = next;
  }
  let raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateMarkers(); }); };
  map.on('render', () => { if (map.isSourceLoaded('confs')) schedule(); });

  await new Promise<void>((res) => (map.loaded() ? res() : map.once('load', () => res())));

  // Cyan atmosphere rim (CSS) — the globe's screen radius follows MapLibre's getGlobeRadiusPixels().
  const rim = document.createElement('div');
  rim.className = 'globe-rim';
  rim.setAttribute('aria-hidden', 'true');
  el.parentElement!.insertBefore(rim, el.nextSibling);
  let proj = opts.projection;
  const placeRim = () => {
    const z = map.getZoom(), lat = map.getCenter().lat, pitch = map.getPitch();
    const R = (512 * Math.pow(2, z)) / (2 * Math.PI) / Math.cos((lat * Math.PI) / 180);
    // perspective: the visible limb of a sphere seen from the camera (MapLibre fov ≈ 36.87°)
    const f = el.clientHeight / 2 / Math.tan((36.87 * Math.PI) / 360);
    const D = f + R;
    const r = (f * R) / Math.sqrt(D * D - R * R);
    const show = proj === 'globe' && pitch < 4 && r < Math.max(el.clientWidth, el.clientHeight) * 0.9;
    rim.style.opacity = show ? '1' : '0';
    if (show) {
      rim.style.width = rim.style.height = `${2 * r}px`;
      rim.style.transform = `translate(${el.clientWidth / 2 - r}px, ${el.clientHeight / 2 - r}px)`;
    }
  };
  map.on('move', placeRim);
  map.on('resize', placeRim);
  placeRim();

  const api: MapApi = {
    map,
    setConfs(list, colorOf) {
      const groups = new Map<string, Conf[]>();
      for (const c of list) {
        if (c.lat == null || c.lon == null) continue;
        const k = `${c.lat.toFixed(2)},${c.lon.toFixed(2)}`;
        const g = groups.get(k) || [];
        g.push(c);
        groups.set(k, g);
      }
      byId.clear();
      const features: GeoJSON.Feature[] = [];
      for (const [k, g] of groups) {
        byId.set(k, g.map((c) => c.id));
        const urgent = g.filter((c) => isUrgent(c)).length;
        features.push({
          type: 'Feature', properties: { key: k, n: g.length, urgent, cc: g[0].country || '', color: colorOf(g[0]) },
          geometry: { type: 'Point', coordinates: [g[0].lon!, g[0].lat!] },
        });
      }
      for (const m of onScreen.values()) m.remove();
      onScreen.clear();
      markers.clear();
      (map.getSource('confs') as GeoJSONSource).setData({ type: 'FeatureCollection', features });
    },
    setTheme(theme) {
      const Q = PALETTE[theme];
      map.setPaintProperty('bg', 'background-color', Q.ocean);
      map.setPaintProperty('country-fill', 'fill-color', ['case', ['boolean', ['feature-state', 'hover'], false], Q.hover, ['boolean', ['feature-state', 'has'], false], Q.has, Q.land]);
      map.setPaintProperty('lights', 'circle-color', Q.lights);
      map.setPaintProperty('lights', 'circle-opacity', theme === 'dark' ? ['interpolate', ['linear'], ['zoom'], 0, 0.55, 6, 0.4] : 0.18);
      for (const l of ['border-glow', 'border', 'border-hover']) map.setPaintProperty(l, 'line-color', Q.line);
      map.setPaintProperty('border-glow', 'line-opacity', theme === 'dark' ? 0.22 : 0.12);
      map.setSky(skyFor(theme));
    },
    setProjection(p) {
      proj = p;
      map.setProjection({ type: p });
      placeRim();
    },
    flyToConf(c, o = {}) {
      return new Promise((res) => {
        if (c.lat == null || c.lon == null) return res();
        map.stop();
        const z = Math.max(map.getZoom(), el.clientWidth < 720 ? 3.2 : 3.8);
        let done = false;
        const finish = () => { if (!done) { done = true; map.off('moveend', check); res(); } };
        const check = () => {
          const ctr = map.getCenter();
          if (!map.isMoving() && Math.abs(ctr.lng - c.lon!) < 25 && Math.abs(ctr.lat - c.lat!) < 25) finish();
        };
        map.on('moveend', check);
        map.flyTo({ center: [c.lon, c.lat], zoom: z, pitch: o.simple ? 0 : el.clientWidth < 720 ? 18 : 38, bearing: 0, offset: [0, o.offsetY || 0], duration: o.simple ? 0 : 1600, essential: true });
        setTimeout(finish, o.simple ? 60 : 2600);
      });
    },
    flyTo(lon, lat, zoom = 3.2) {
      map.flyTo({ center: [lon, lat], zoom, pitch: 0, duration: 1400, essential: true });
    },
    project(lon, lat) {
      const pt = map.project([lon, lat]);
      // Hidden on the far side of the globe?
      const tr = (map as unknown as { transform: { isLocationOccluded?: (l: maplibregl.LngLat) => boolean } }).transform;
      const occluded = tr.isLocationOccluded ? tr.isLocationOccluded(new maplibregl.LngLat(lon, lat)) : false;
      return { x: pt.x, y: pt.y, visible: !occluded };
    },
    setCountryCounts(m) {
      counts = m;
      applyHas();
    },
    upgradeBorders() {
      const go = async () => {
        try {
          const [{ feature }, topo] = await Promise.all([
            import('topojson-client'),
            fetch(`${BASE}geo/countries-50m.topo.json`).then((r) => r.json()),
          ]);
          const fc = feature(topo, topo.objects.countries) as unknown as FC;
          fc.features.forEach((f: GeoJSON.Feature, i: number) => { f.id = i + 1; });
          geoData = fc;
          (map.getSource('countries') as GeoJSONSource).setData(fc);
          indexCountries();
          map.once('idle', applyHas);
        } catch { /* keep 110m */ }
      };
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => void }).requestIdleCallback;
      if (ric) ric(go, { timeout: 4000 }); else setTimeout(go, 2500);
    },
    resize() { map.resize(); },
  };
  return api;
}

function skyFor(theme: 'dark' | 'light'): maplibregl.SkySpecification {
  return theme === 'dark'
    ? { 'sky-color': '#050A18', 'horizon-color': '#1b6f8f', 'fog-color': '#0a2a44', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.2, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] }
    : { 'sky-color': '#e9f1f8', 'horizon-color': '#9fd8ee', 'fog-color': '#d6ecf7', 'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.2, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] };
}

/** Zoom at which the globe fills ~80% of the shorter side of the map. */
function globeZoom(el: HTMLElement) {
  const m = Math.max(300, Math.min(el.clientWidth, el.clientHeight));
  return Math.max(0.6, Math.log2((0.8 * m * Math.PI) / 512));
}
