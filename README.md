# OiOi ConfMap · 学术会议全息地图

[中文](#中文) · [English](#english) · [日本語は UI のみ対応](#english)

![OiOi ConfMap — globe](docs/screenshots/desktop-globe.png)

| Hologram card | Mobile | Timeline | Light theme (CS) |
|---|---|---|---|
| ![card](docs/screenshots/desktop-hologram.png) | ![mobile](docs/screenshots/mobile-hologram.png) | ![timeline](docs/screenshots/desktop-timeline.png) | ![light](docs/screenshots/desktop-cs-light.png) |

---

## 中文

**OiOi ConfMap** 把各学科重要学术会议放到一个“深空全息”地球上：国旗徽章标出举办地，点开会议，光柱从城市升起，全息卡片投射出会期、所有截止时间（自动换算成你的本地时区）、CME 学分、官网与倒计时。

* **学科**：医学（麻醉 / 重症 / 疼痛 / 医学 AI / 综合 / 中国医学会议 / 临床专科子筛选）、计算机（CCF / CORE / 清华 TH-CPL 分级，每日同步 ccf-deadlines）、生命科学、物理、数学、地球、工程、社科。
* **视图**：地图（地球 / 平面）、时间轴（12 个月甘特图）、我的会议（收藏 + 倒计时 + 订阅 .ics）、日历。
* **筛选**：时间范围、形式、国家、仍可投稿、分级（CS）/级别、模糊搜索；按截止或会期排序。
* **体验**：中 / 英 / 日三语；深色 / 浅色；“简洁模式”与 `prefers-reduced-motion` 自动关闭特效，低端设备自动降级；PWA 离线；每个学科一个预渲染页面（SEO、JSON-LD、sitemap）；键盘可操作（`/` 搜索、`Esc` 关闭、方向键浏览列表）。
* **开放 API**（未来 iOS App 使用）：`/api/v1/{discipline}.json`、`all.json`、`countries.json`、`meta.json`、`/api/v1/ics/{discipline}.ics` 日历订阅。
* **无境外 CDN**：地图库、国旗、边界、字体全部自托管（系统字体），适合中国大陆访问。

### 当前数据（构建时）

| 学科 | 会议届数 |
|---|---|
| 医学（麻醉 54 · 重症 20 · 疼痛 10 · 医学 AI 21 · 综合 19 · 中国/东亚 40 · 临床专科 25） | 189 |
| 计算机（ccf-deadlines） | 604 |
| 生命科学 / 物理 / 数学 / 地球 / 工程 / 社科 | 43 / 22 / 22 / 40 / 23 / 30 |

### 本地运行

```bash
# 1) 数据（Python 3.11+）
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
git clone --depth 1 https://github.com/ccfddl/ccf-deadlines.git vendor/ccf-deadlines
.venv/bin/python scripts/build_data.py --src vendor/ccf-deadlines --strict   # → public/api/v1/
.venv/bin/python -m pytest -q
.venv/bin/python scripts/check_stale.py                                       # 待核对清单

# 2) 网站（Node 20+）
npm ci
npm run dev            # http://localhost:5173/
npm run build          # → dist/（含预渲染页面、sitemap、_headers）
npm run preview
```

修改会议数据：编辑 `data/disciplines/*.yml`（格式见 [`data/SCHEMA.md`](data/SCHEMA.md)），每一届必须有官方 `source`。部署见 [`DEPLOY.md`](DEPLOY.md)。

---

## English

**OiOi ConfMap** puts the important meetings of each discipline on a "deep-space hologram" globe. Flag badges mark host cities; click a conference and a light beam rises from the city while a holographic card projects the dates, every deadline (converted to *your* time zone), CME credits, the official site and a live countdown.

* **Disciplines** — Medicine with sub-filters (Anesthesiology, Critical care, Pain, Medical AI, General, China, Clinical specialties), Computer Science (CCF / CORE / TH-CPL rank filters, synced daily from ccf-deadlines), Life sciences, Physics, Math, Earth, Engineering, Social sciences.
* **Views** — Map (globe / flat), Timeline (12-month Gantt), Saved ("My conferences" with countdowns and .ics export), Calendar.
* **Filters** — time range, format, country, deadline-open-only, rank / tier, fuzzy search, sort by deadline or start.
* **UX** — zh / en / ja, dark / light, Simple mode (+ `prefers-reduced-motion` and low-end GPU auto-degrade), offline PWA, per-discipline prerendered pages with JSON-LD and sitemap, keyboard + ARIA.
* **Open API** — `api/v1/{discipline}.json`, `all.json`, `countries.json`, `meta.json`, `api/v1/ics/{discipline}.ics` (the contract for the future iOS app; documented in [`data/SCHEMA.md`](data/SCHEMA.md)).
* **No foreign CDN** — MapLibre, flags, borders and fonts are self-hosted / system fonts, so it loads fast in mainland China.

### Run locally

See the commands above (Python pipeline → `public/api/v1/`, then `npm run dev` / `npm run build`). Screenshots: `npx playwright install chromium && npm run screenshots`.

### Repository layout

```
data/            disciplines.yml (tabs) · disciplines/*.yml (curated) · SCHEMA.md · schema/*.json · geo_overrides.yml
scripts/         build_data.py · check_stale.py · verify_llm.py · import_reference.py · build_geo.py
                 confmap/ (geoparse, model, ccf, ics) · copy-assets.mjs · prerender.mjs · screenshot.mjs
tests/           pytest suite for the pipeline
src/             Vite + TypeScript front end (MapLibre GL v5 globe, hologram card, views, i18n)
public/          api/v1 (generated, committed) · geo/lights.json · icons · sw.js · manifest
.github/         ci.yml · sync.yml (daily 02:23 UTC) · verify.yml (optional LLM check → PR) · issue templates
```

### Credits & licences

* Code: **MIT** ([LICENSE](LICENSE)). Data: **CC BY 4.0** ([data/LICENSE-DATA.md](data/LICENSE-DATA.md)), CS data MIT.
* **Inspired by and partly derived from [xzx34/conference-map](https://github.com/xzx34/conference-map) (MIT / CC BY 4.0)** — the offline geocoder and seven non-CS discipline datasets.
* CS data: [ccfddl/ccf-deadlines](https://github.com/ccfddl/ccf-deadlines) (MIT).
* [MapLibre GL JS](https://maplibre.org/) (BSD-3), [flag-icons](https://github.com/lipis/flag-icons) (MIT), [world-atlas](https://github.com/topojson/world-atlas) (ISC) with [Natural Earth](https://www.naturalearthdata.com/) (public domain), [GeoNames](https://www.geonames.org/) (CC BY 4.0). Full texts in [`licenses/`](licenses) and [NOTICE](NOTICE).

Made by [OiOi MedAI Academy](https://oioi-academy.com). Always confirm dates and deadlines on the official website.
