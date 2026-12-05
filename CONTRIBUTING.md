# Contributing · 参与贡献

感谢帮忙！最有价值的贡献是**核对会议信息**：日期、城市、截止时间与时区。
Thank you! The most valuable contribution is **checking conference facts** against official pages.

## 报错 / Report an error

Use the website's **⚑ Report an error** link (footer) or open an issue with the *Report a data error* template.
Please include an **official** source link (society / congress website).

## 修改数据 / Edit data

1. Find the file in `data/disciplines/` (`anesthesiology.yml`, `critical-care.yml`, `pain.yml`, `medical-ai.yml`,
   `general-medicine.yml`, `medicine-cn.yml`, `life.yml`, …). Computer science comes from
   [ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) — please send CS fixes there.
2. Follow [`data/SCHEMA.md`](data/SCHEMA.md). Minimal edition:

   ```yaml
   - year: 2027
     start: 2027-10-15
     end: 2027-10-19
     city: Boston
     country: US
     format: in_person
     deadlines:
       - {type: abstract, date: 2027-03-30, time: "23:59", timezone: America/Chicago}
     source: https://www.asahq.org/annualmeeting
     checked: 2026-12-03
     confidence: high
   ```

   * Quote times (`"23:59"`). Time zones: IANA (`Europe/Paris`), `AoE`, or `UTC+8`.
   * No time zone published? Write `timezone: TBD` — the site then counts down to the earliest possible moment and warns.
   * A city the build cannot locate → add it to `data/geo_overrides.yml` or give `lat` / `lon`.
3. Run `pip install -r requirements.txt && python -m pytest -q && python scripts/build_data.py --strict`.
4. Open a pull request (the template has a checklist). CI runs tests, the strict schema build and the site build.

Adding a new medical sub-discipline: create `data/disciplines/<slug>.yml` with `parent: medicine`, add the slug to
`children` in `data/disciplines.yml` (chip order) and a colour in `CHILD_COLORS` (`src/main.ts`).

## 代码 / Code

* Front end: Vite + TypeScript, no framework. `npm ci && npm run dev`.
* UI strings: `src/i18n.ts` (zh, en, ja — all three).
* No CDNs, no webfonts, no trackers. Respect `prefers-reduced-motion` and Simple mode.
* Commit prefixes: `data:`, `feat:`, `fix:`, `docs:`, `ci:`.

By contributing you agree that code is licensed MIT and data CC BY 4.0.
