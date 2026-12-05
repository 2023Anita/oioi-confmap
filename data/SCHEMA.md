# OiOi ConfMap data schema (v1)

One YAML file per discipline in `data/disciplines/<slug>.yml`. The machine-checked
version of this document is [`data/schema/discipline.schema.json`](schema/discipline.schema.json);
`scripts/build_data.py` validates every file against it (`--strict` turns problems into errors).

Top-level tabs (Medicine, CS, Life sciences …) are declared in [`data/disciplines.yml`](disciplines.yml).
A discipline file whose `parent` is one of those tabs becomes a sub-filter chip under it
(e.g. `anesthesiology` → chip under **Medicine**).

Computer science is **not** curated here: it is converted from
[ccfddl/ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) on every build (see `scripts/confmap/ccf.py`).
Fix CS errors upstream.

```yaml
discipline:
  slug: anesthesiology            # url segment: lowercase ascii, digits, '-'
  name_zh: 麻醉学
  name_en: Anesthesiology
  name_ja: 麻酔科学
  parent: medicine                # optional: a tab slug from data/disciplines.yml
  tags:                           # optional: labels for series.tags codes
    REG: {zh: 区域麻醉, en: Regional anesthesia, ja: 区域麻酔}

series:
  - id: asa                       # unique in the file, lowercase ascii / digits / '-'
    name: ASA ANESTHESIOLOGY      # short name as commonly written
    full_name_en: American Society of Anesthesiologists Annual Meeting
    full_name_zh: 美国麻醉医师协会年会
    full_name_ja: 米国麻酔科学会年次総会      # optional
    url: https://www.asahq.org/annualmeeting  # series homepage (official)
    organizer: American Society of Anesthesiologists
    tags: [REG]                   # optional: codes from discipline.tags or free text
    tier: 1                       # optional: 1 flagship, 2 major specialised meeting
    rank: {ccf: A, core: A*, thcpl: A}   # CS only (filled from ccf-deadlines)
    checked: 2026-12-03           # optional: date the series page was last checked
    editions:
      - year: 2027
        start: 2027-10-08         # ISO date, or TBD
        end: 2027-10-12           # ISO date, or TBD
        city: San Francisco       # English city name, or TBD
        country: US               # ISO 3166-1 alpha-2, or TBD
        venue: Moscone Center     # optional
        lat: 37.7843              # optional: skip geocoding (otherwise GeoNames + data/geo_overrides.yml)
        lon: -122.4008
        format: in_person         # in_person | hybrid | virtual
        url: https://...          # optional edition page
        deadlines:                # only officially announced deadlines
          - type: abstract        # abstract | paper | late_breaking | early_bird_registration | registration
            date: 2027-03-31      # ISO date, or TBD
            time: "23:59"         # optional HH:MM (24h, local to timezone). Missing → 23:59
            timezone: America/Chicago   # IANA zone, AoE, or UTC±H[:MM]
            note: Abstracts and posters      # optional
        cme: "AMA PRA Category 1 Credits™"   # optional: CME / CPD credit statement
        source: https://...       # REQUIRED: official page where date/place/deadlines were confirmed
        checked: 2026-12-03       # date the edition was last verified against `source`
        confidence: high          # high = read on official page; medium = official but indirect/partial
        notes: free text          # optional
```

## Rules

* **Every edition needs `source`, an official page** (society or congress site). Unknown → `TBD`. Never guess:
  people book flights and submit abstracts from this data.
* When two official pages disagree on a deadline, list the **earlier** one and say so in `note`.
* A deadline published with no time zone: use the congress's local zone only if an official page says so;
  otherwise leave it out and write a YAML comment.
* List this year's edition and announced editions up to two years ahead.
* After checking an edition, set `checked:` even if nothing changed. `scripts/check_stale.py` skips items
  checked in the last 30 days (2 days when a deadline is within a week).
* A place the build cannot geocode is reported; add it to `data/geo_overrides.yml` or give `lat`/`lon`.
* Strings with `: ` must be quoted.

## Output API (`public/api/v1/`)

| File | Content |
|---|---|
| `meta.json` | API version, generated time, discipline tree with counts, sources & licenses |
| `{slug}.json` | `{discipline, generated, conferences[]}` — a tab (e.g. `medicine.json`) contains all its children |
| `all.json` | every conference |
| `countries.json` | per-country counts (total + per discipline) and a representative coordinate |
| `ics/{slug}.ics` | iCalendar feed: one all-day event per edition + one event per deadline |

Each `conferences[]` record:

```json
{"id":"asa-2027","series_id":"asa","discipline":"anesthesiology","parent":"medicine",
 "name":"ASA ANESTHESIOLOGY","full_name_en":"…","full_name_zh":"…","full_name_ja":null,
 "url":"https://…","organizer":"…","tags":["REG"],"tier":1,"rank":null,
 "year":2027,"start":"2027-10-08","end":"2027-10-12","city":"San Francisco","country":"US",
 "venue":"Moscone Center","lat":37.78,"lon":-122.4,"format":"in_person",
 "deadlines":[{"type":"abstract","date":"2027-03-31","time":"23:59","timezone":"America/Chicago","tz_unknown":false,
               "utc":"2027-04-01T04:59:00Z","label":null,"note":null}],
 "cme":"…","source":"https://…","checked":"2026-12-03","confidence":"high","notes":null}
```

Times in `utc` are ISO 8601 UTC; clients convert to the user's local time and compute the next
deadline themselves (the API stays byte-identical from day to day when nothing changed).
A deadline whose time zone was not stated (`timezone: TBD` in YAML) has `tz_unknown: true` and its `utc`
is the **earliest** moment that date ends anywhere (UTC+14), so a countdown never makes anyone late.

### Tolerated spellings
The loader (`scripts/confmap/model.py`) also accepts a few aliases and normalises them before validation:
`subs`→`tags` (discipline), `sub` (one tag code on a series), `confs`→`editions`, `title`→`name`, `link`→`url`,
`society`→`organizer`, `description`→`full_name_en`, `title_zh`→`full_name_zh`, `note`→`notes`,
deadline `label` (shown text) / `comment`→`note`, deadline type aliases (`abstract_deadline`, `deadline`→`paper`,
`early_bird`…), format aliases (`in-person`, `online`…), `cme: true` → "CME", `cme: unknown` → none,
and unquoted `23:59` (YAML 1.1 reads it as the number 1439).
