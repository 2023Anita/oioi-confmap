# AGENTS.md — rules for coding agents (Codex, Claude, …)

Owner: OiOi MedAI Academy (GitHub `2023anita`). Product: **OiOi ConfMap · 学术会议全息地图**.
Read this file, `README.md`, `DEPLOY.md` and `data/SCHEMA.md` before changing anything.

## Ground rules

1. **Data accuracy beats coverage.** Every edition needs an official `source` URL. Unknown → `TBD`. Never
   invent a date, city or deadline; never "fill in" a time zone. When two official pages disagree, use the
   earlier deadline and say so in `note`. Doctors submit abstracts and book flights from this data.
2. **Do not hand-edit generated files**: `public/api/v1/**` is written by `scripts/build_data.py`;
   `dist/` by `npm run build`. Edit `data/**` or code, then rebuild.
3. **CS data is upstream** (`ccfddl/ccf-deadlines`). Fix CS errors there, not here (except
   `data/geo_overrides.yml` for places the geocoder cannot resolve).
4. **No foreign CDNs / Google services / webfonts** — users are mostly in mainland China. New front-end
   dependencies are bundled by Vite or copied by `scripts/copy-assets.mjs`.
5. **Licences**: keep `LICENSE` (MIT), `NOTICE` (credit line *"Inspired by and partly derived from
   xzx34/conference-map (MIT / CC BY 4.0)"*), `licenses/*`, `data/LICENSE-DATA.md`, and the attribution
   header on converted YAML files. The build must keep copying `ccf-deadlines-LICENSE.txt`.
6. **All UI text goes through `src/i18n.ts`** with zh, en **and** ja. No hard-coded strings in views.
7. **Accessibility & motion**: interactive things are `<button>`/`<a>`, keep ARIA labels, keyboard paths
   (`/`, `Esc`, arrows) and `prefers-reduced-motion` / Simple mode (all effects must be switch-off-able).
8. **Never** auto-merge LLM changes, push secrets, or deploy from an agent session unless the owner asks.
   Ask the owner before: renaming the repo, changing licences, custom domains, anything that costs money.
9. Commit prefixes: `data:`, `feat:`, `fix:`, `docs:`, `ci:`, `chore:`.

## Commands

```bash
pip install -r requirements.txt
git clone --depth 1 https://github.com/ccfddl/ccf-deadlines.git vendor/ccf-deadlines
python scripts/build_data.py --src vendor/ccf-deadlines --strict   # validate + regenerate API
python -m pytest -q
python scripts/check_stale.py
npm ci && npm run build      # BASE_URL / SITE_URL env, see DEPLOY.md
npm run dev
npx playwright install chromium && npm run screenshots   # docs/screenshots/*.png
```

## Architecture (short)

* `scripts/confmap/model.py` — YAML loading (dates kept as strings), alias normalisation, JSON-Schema validation.
* `scripts/confmap/geoparse.py` — offline GeoNames geocoder + date / time-zone parsing (derived from conference-map).
* `scripts/confmap/ccf.py` — ccf-deadlines → our schema (keeps CCF/CORE/TH-CPL ranks).
* `scripts/build_data.py` — emits `{slug}.json`, tab files (a tab = union of its children), `all.json`,
  `countries.json`, `meta.json`, `ics/*.ics`; stable output (unchanged data ⇒ no diff).
* `src/main.ts` (state, panels, events) · `src/map.ts` (MapLibre globe, flag markers, clusters, country hover)
  · `src/holo.ts` (beam, hologram card, particles) · `src/views.ts` (timeline, calendar, saved) · `src/data.ts`
  (types, filters, fuzzy search, time) · `src/state.ts` (URL + localStorage) · `src/i18n.ts`.
* `scripts/prerender.mjs` — per-discipline HTML with SEO head + crawlable list, sitemap, robots, `_headers`.

## Acceptance checklist (run before you say "done")

- [ ] `python -m pytest -q` passes
- [ ] `python scripts/build_data.py --src vendor/ccf-deadlines --strict` exits 0 (no schema errors, no unresolved curated places)
- [ ] `npm run build` passes with `BASE_URL=/` **and** with `BASE_URL=/conferences/` (output in `dist/conferences/`)
- [ ] Local preview: globe renders, flag markers visible, cluster counts correct, hovering a country lights its border + tooltip
- [ ] Clicking a list row: camera flies, beam + ripples appear, hologram card shows dates, countdown ring, all deadlines in local time, format, CME, organizer, official link; Save / Add to calendar / Share work; `Esc` closes with particle dissolve
- [ ] Share URL (`?c=<id>`) reopens the same card after reload
- [ ] Medicine tab shows sub-chips; CS shows CCF/CORE/TH-CPL rank filter
- [ ] Timeline, Saved (countdowns + .ics download + feed links) and Calendar views render
- [ ] zh / en / ja, dark / light, Simple mode, mobile width 390 px (bottom sheet card, drawer list) — no overflow, no console errors
- [ ] No request to a third-party origin at runtime (DevTools → Network: only the site's own origin)
- [ ] Lighthouse mobile ≥ 90 (Performance, Accessibility, Best Practices, SEO) on a production build
- [ ] Screenshots in `docs/screenshots/` updated after visible UI changes; `public/og.png` regenerated if the look changed
